import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  untrack,
  type JSX,
} from 'solid-js';

import Button from '../../components/ui/Button';
import { cx } from '../../components/ui/cx';
import Dialog from '../../components/ui/Dialog';
import SegmentedControl, {
  type SegmentedOption,
} from '../../components/ui/SegmentedControl';
import { seatCount } from '../../core/rules';
import type { WinMethod } from '../../core/types';
import type { Messages } from '../../i18n/messages';
import { winMethodLabel } from '../../i18n/terms';
import { useLocale, useMessages } from '../../i18n/use-messages';
import {
  dealerSeatIndex,
  entryWriteFailures,
  potBeforeEntry,
  RIICHI_STICK_VALUE,
  type CalculatorHandDetail,
  type HandEntryDetail,
  type Session,
  type SessionEntry,
  sessionPot,
} from '../../store/sessions';
import {
  DELTA_CHIP_CLASS,
  deltaTone,
  parseIntegerInput,
  signedPoints,
} from './deltas';
import { handDetailLabel } from './entry-detail';
import type { EntryDraft } from './EntryDialog';
import { PointsField, TextField } from './Fields';
import {
  assertPotCovers,
  hanFuDeltas,
  handDetail,
  MAX_QUICK_HAN,
  manualDeltas,
  QuickHandError,
  storedHandDeltas,
  toPlayerDeltas,
} from './hand-quick';
import { roundLabelText } from './round-state';

export interface QuickHandDialogProps {
  /** Present when editing a hand record that carries seat roles. */
  entry?: SessionEntry;
  onClose: () => void;
  /** Returns an error message, or undefined when the store accepted the entry. */
  onSubmit: (draft: EntryDraft) => string | undefined;
  session: Session;
}

type PaymentMode = 'hanFu' | 'manual';

type PreviewResult = QuickHandPreview | { error: string };

interface QuickHandPreview {
  deltas: number[];
  detail: HandEntryDetail;
  potDelta: number;
}

/** Narrowing guard for details that carry both fu and han. */
function hasFuHan(
  detail: HandEntryDetail,
): detail is HandEntryDetail & { fu: number; han: number } {
  return detail.fu !== undefined && detail.han !== undefined;
}

/** Adds or re-maps a hand from the table without opening the full calculator. */
function QuickHandDialog(props: QuickHandDialogProps): JSX.Element {
  const t = useMessages();
  const locale = useLocale();
  const stored = untrack(() => props.entry);
  const storedDetail = (() => {
    const detail = stored?.detail;
    return detail?.source === 'calculator' || detail?.source === 'quick'
      ? detail
      : undefined;
  })();
  const calculatorEdit = storedDetail?.source === 'calculator';
  const editing = stored !== undefined;

  const initialDealer = untrack(() => {
    const fromDetail = storedDetail?.dealerPlayerId;
    return seatIndexById(
      props.session,
      fromDetail,
      dealerSeatIndex(props.session),
    );
  });
  const initialWinner = untrack(() =>
    seatIndexById(props.session, storedDetail?.winnerPlayerId, 0),
  );
  const initialDiscarder = untrack(() => {
    const fromDetail = seatIndexById(
      props.session,
      storedDetail?.discarderPlayerId,
      initialWinner === 0 ? 1 : 0,
    );
    return fromDetail === initialWinner
      ? initialWinner === 0
        ? 1
        : 0
      : fromDetail;
  });
  const initialSticks = untrack(() => {
    if (storedDetail?.riichiSticks !== undefined) {
      return String(storedDetail.riichiSticks);
    }
    if (stored !== undefined && stored.potDelta % RIICHI_STICK_VALUE === 0) {
      return String(Math.max(0, -stored.potDelta / RIICHI_STICK_VALUE));
    }
    // A new hand collects the whole pot, so the field starts at its stick count.
    const pot = sessionPot(props.session);
    return pot % RIICHI_STICK_VALUE === 0
      ? String(pot / RIICHI_STICK_VALUE)
      : String(Math.floor(pot / RIICHI_STICK_VALUE));
  });
  const initialHonba = untrack(() =>
    storedDetail !== undefined
      ? String(storedDetail.honba)
      : String(props.session.honba),
  );
  const initialMode = untrack<PaymentMode>(() => {
    if (storedDetail?.source === 'quick' && storedDetail.fu === undefined) {
      return 'manual';
    }
    return 'hanFu';
  });
  const initialPayments = untrack(() =>
    props.session.players.map((player, seat) => {
      if (seat === initialWinner || stored === undefined) {
        return '0';
      }
      const delta = stored.deltas[player.id] ?? 0;
      return String(Math.max(0, -delta));
    }),
  );

  const [winnerSeat, setWinnerSeat] = createSignal(initialWinner);
  const [dealerSeat, setDealerSeat] = createSignal(initialDealer);
  const [method, setMethod] = createSignal<WinMethod>(
    untrack(() => storedDetail?.winMethod ?? 'ron'),
  );
  const [mode, setMode] = createSignal<PaymentMode>(initialMode);
  const [discarderSeat, setDiscarderSeat] = createSignal(initialDiscarder);
  const [hanText, setHanText] = createSignal(
    untrack(() =>
      storedDetail !== undefined && hasFuHan(storedDetail)
        ? String(storedDetail.han)
        : '3',
    ),
  );
  const [fuText, setFuText] = createSignal(
    untrack(() =>
      storedDetail !== undefined && hasFuHan(storedDetail)
        ? String(storedDetail.fu)
        : '30',
    ),
  );
  const [honbaText, setHonbaText] = createSignal(initialHonba);
  const [sticksText, setSticksText] = createSignal(initialSticks);
  const [roundText, setRoundText] = createSignal(
    untrack(() =>
      storedDetail?.source === 'quick'
        ? storedDetail.roundText
        : storedDetail?.source === 'calculator'
          ? ''
          : roundLabelText(props.session),
    ),
  );
  const [payments, setPayments] = createSignal<string[]>(initialPayments);
  const [error, setError] = createSignal('');

  const methodOptions = createMemo<readonly SegmentedOption<WinMethod>[]>(
    () => [
      { label: winMethodLabel('ron', locale()), value: 'ron' },
      { label: winMethodLabel('tsumo', locale()), value: 'tsumo' },
    ],
  );
  const modeOptions = createMemo<readonly SegmentedOption<PaymentMode>[]>(
    () => [
      { label: t().quickHanFuMode, value: 'hanFu' },
      { label: t().directPointsMode, value: 'manual' },
    ],
  );
  const seatOptions = (excludeSeat?: number): SegmentedOption<string>[] =>
    props.session.players.map((player, seat) => ({
      disabled: seat === excludeSeat,
      label: player.name,
      value: String(seat),
    }));
  const dealerOptions = (): SegmentedOption<string>[] =>
    props.session.players.map((player, seat) => ({
      label: player.name,
      value: String(seat),
    }));

  const effectiveMode = (): PaymentMode => (calculatorEdit ? 'hanFu' : mode());
  const effectiveMethod = (): WinMethod =>
    storedDetail?.source === 'calculator' ? storedDetail.winMethod : method();
  const currentHonba = (): string =>
    editing && !calculatorEdit
      ? honbaText()
      : String(storedDetail?.honba ?? props.session.honba);
  const currentRound = (): string => {
    if (storedDetail?.source === 'calculator') {
      return '';
    }
    if (editing) {
      return roundText();
    }
    return roundLabelText(props.session);
  };

  const chooseWinner = (value: string) => {
    const seat = Number(value);
    setWinnerSeat(seat);
    if (discarderSeat() === seat) {
      setDiscarderSeat(seat === 0 ? 1 : 0);
    }
  };

  const updatePayment = (seat: number, value: string) => {
    setPayments(previous =>
      previous.map((current, index) => (index === seat ? value : current)),
    );
  };

  const preview = createMemo<PreviewResult>(() => {
    try {
      const winner = winnerSeat();
      const dealer = dealerSeat();
      const players = props.session.players;
      const winnerPlayer = players[winner];
      const dealerPlayer = players[dealer];
      if (winnerPlayer === undefined || dealerPlayer === undefined) {
        throw new Error(t().gamePlayerMissing);
      }
      const winMethod = effectiveMethod();
      const honbaValue = requireInteger(currentHonba(), t().honbaField, t());
      const sticks = requireInteger(sticksText(), t().riichiSticks, t());
      // Replay the entries before this one, so an edit sees the pot it had when
      // it was recorded rather than the pot after later entries.
      const availablePot = potBeforeEntry(props.session, stored);
      if (availablePot % RIICHI_STICK_VALUE !== 0) {
        throw new Error(t().quickPotNotWhole(availablePot));
      }
      assertPotCovers(sticks, availablePot);
      const potDelta = 0 - sticks * RIICHI_STICK_VALUE;
      const potIssue = entryWriteFailures(
        { deltas: {}, id: stored?.id ?? 'preview', kind: 'hand', potDelta },
        availablePot,
      )[0];
      if (potIssue?.code === 'potLeftover') {
        throw new Error(t().quickPotLeftover(potIssue.pot, sticks));
      }
      const discarderPlayer = players[discarderSeat()];
      if (winMethod === 'ron' && discarderPlayer === undefined) {
        throw new Error(t().gamePlayerMissing);
      }
      const labelInput = {
        dealerPlayerId: dealerPlayer.id,
        dealerSeat: dealer,
        honba: honbaValue,
        riichiSticks: sticks,
        round: currentRound(),
        winMethod,
        winnerPlayerId: winnerPlayer.id,
        winnerSeat: winner,
        ...(winMethod === 'ron' && discarderPlayer !== undefined
          ? { discarderPlayerId: discarderPlayer.id }
          : {}),
      };

      if (storedDetail?.source === 'calculator') {
        const expectedPlayers = seatCount(props.session.rule);
        if (props.session.players.length !== expectedPlayers) {
          throw new Error(
            t().quickNeedsPlayers(
              expectedPlayers,
              props.session.players.length,
            ),
          );
        }
        const fu = storedDetail.fu;
        const han = storedDetail.han;
        const common = {
          dealerSeat: dealer,
          fu,
          han,
          honba: honbaValue,
          riichiSticks: sticks,
          rule: props.session.rule,
          winnerSeat: winner,
        };
        const deltas =
          winMethod === 'ron'
            ? storedHandDeltas({
                ...common,
                discarderSeat: discarderSeat(),
                limit: storedDetail.limit,
                winMethod: 'ron',
              })
            : storedHandDeltas({
                ...common,
                limit: storedDetail.limit,
                winMethod: 'tsumo',
              });
        const detail: CalculatorHandDetail = {
          ...storedDetail,
          dealerPlayerId: dealerPlayer.id,
          points: deltas[winner] ?? 0,
          riichiSticks: sticks,
          winnerPlayerId: winnerPlayer.id,
          ...(winMethod === 'ron' && discarderPlayer !== undefined
            ? { discarderPlayerId: discarderPlayer.id }
            : {}),
        };
        if (winMethod !== 'ron') {
          delete detail.discarderPlayerId;
        }
        return { deltas, detail, potDelta };
      }

      if (effectiveMode() === 'manual') {
        const entered = props.session.players.map((player, seat) =>
          seat === winner
            ? 0
            : requireInteger(
                payments()[seat] ?? '0',
                t().paymentOfField(player.name),
                t(),
              ),
        );
        return {
          deltas: manualDeltas({
            payments: entered,
            playerCount: entered.length,
            riichiSticks: sticks,
            winnerSeat: winner,
          }),
          detail: handDetail(labelInput),
          potDelta,
        };
      }

      const han = requireInteger(hanText(), t().hanField, t());
      const fu = requireInteger(fuText(), t().fuField, t());
      const expectedPlayers = seatCount(props.session.rule);
      if (props.session.players.length !== expectedPlayers) {
        throw new Error(
          t().quickNeedsPlayers(expectedPlayers, props.session.players.length),
        );
      }
      if (han < 1 || han > MAX_QUICK_HAN) {
        throw new Error(t().quickHanRange(MAX_QUICK_HAN));
      }
      if (fu < 20 || fu > 110) {
        throw new Error(t().quickFuRange);
      }
      if (honbaValue < 0) {
        throw new Error(t().quickHonbaNegative);
      }
      const common = {
        dealerSeat: dealer,
        fu,
        han,
        honba: honbaValue,
        riichiSticks: sticks,
        rule: props.session.rule,
        winnerSeat: winner,
      };
      const deltas =
        winMethod === 'ron'
          ? hanFuDeltas({
              ...common,
              discarderSeat: discarderSeat(),
              winMethod: 'ron',
            })
          : hanFuDeltas({ ...common, winMethod: 'tsumo' });
      return {
        deltas,
        detail: handDetail({ ...labelInput, fu, han }),
        potDelta,
      };
    } catch (caught) {
      return { error: quickIssueText(caught, t()) };
    }
  });

  const previewData = () => {
    const result = preview();
    return 'error' in result ? undefined : result;
  };
  const previewError = () => {
    const result = preview();
    return 'error' in result ? result.error : '';
  };
  const previewChips = createMemo(() => {
    const result = preview();
    if ('error' in result) {
      return [];
    }
    return props.session.players.map((player, seat) => ({
      delta: result.deltas[seat] ?? 0,
      player,
    }));
  });

  // A store rejection describes the input as it was submitted; any later edit
  // makes it stale, and the preview already reports live validation errors.
  createEffect(() => {
    preview();
    setError('');
  });

  const submit = () => {
    const data = previewData();
    if (!data) {
      setError(previewError());
      return;
    }
    const failure = props.onSubmit({
      deltas: toPlayerDeltas(
        props.session.players.map(player => player.id),
        data.deltas,
      ),
      detail: data.detail,
      // The stored label is the zh rendering of the same detail.
      kind: 'hand',
      label: handDetailLabel(data.detail, 'zh', props.session.players),
      potDelta: data.potDelta,
    });
    if (failure === undefined) {
      props.onClose();
    } else {
      setError(failure);
    }
  };

  return (
    <Dialog
      actions={
        <>
          <Button onClick={props.onClose} variant="ghost">
            {t().cancel}
          </Button>
          <Button disabled={previewData() === undefined} type="submit">
            {editing ? t().save : t().recordHandButton}
          </Button>
        </>
      }
      onClose={props.onClose}
      onSubmit={submit}
      open
      title={editing ? t().editEntryTitle : t().quickHandTitle}
    >
      <div class="game-form">
        <Show when={!editing}>
          <p class="game-form-hint">
            {roundLabelText(props.session)} · {String(props.session.honba)}
            {t().honba} · {t().shareDealer}{' '}
            {props.session.players[dealerSeatIndex(props.session)]?.name ?? ''}
          </p>
        </Show>

        <div class="game-field">
          <span class="game-field-label">{t().winnerField}</span>
          <SegmentedControl
            label={t().winnerField}
            onChange={chooseWinner}
            options={seatOptions()}
            value={String(winnerSeat())}
          />
        </div>

        <Show
          fallback={
            <div class="game-field">
              <span class="game-field-label">{t().methodField}</span>
              <SegmentedControl
                label={t().methodField}
                onChange={setMethod}
                options={methodOptions()}
                value={method()}
              />
            </div>
          }
          when={!calculatorEdit}
        >
          <p class="game-form-hint">
            {winMethodLabel(effectiveMethod(), locale())}
          </p>
        </Show>

        <Show when={!calculatorEdit}>
          <div class="game-field">
            <span class="game-field-label">{t().entryModeField}</span>
            <SegmentedControl
              label={t().entryModeField}
              onChange={setMode}
              options={modeOptions()}
              value={mode()}
            />
          </div>
        </Show>

        <Show when={editing}>
          <div class="game-field">
            <span class="game-field-label">{t().shareDealer}</span>
            <SegmentedControl
              label={t().shareDealer}
              onChange={value => {
                setDealerSeat(Number(value));
              }}
              options={dealerOptions()}
              value={String(dealerSeat())}
            />
          </div>
        </Show>

        <Show when={effectiveMethod() === 'ron'}>
          <div class="game-field">
            <span class="game-field-label">{t().quickDiscarderField}</span>
            <SegmentedControl
              label={t().quickDiscarderField}
              onChange={value => {
                setDiscarderSeat(Number(value));
              }}
              options={seatOptions(winnerSeat())}
              value={String(discarderSeat())}
            />
          </div>
        </Show>

        <Show when={storedDetail?.source === 'calculator'}>
          <p class="game-form-hint">{t().handEditFixedHint}</p>
        </Show>

        <Show
          fallback={
            <div class="game-field-row">
              <For each={props.session.players}>
                {(player, seat) => (
                  <Show when={seat() !== winnerSeat()}>
                    <PointsField
                      label={t().paymentOfField(player.name)}
                      onChange={value => {
                        updatePayment(seat(), value);
                      }}
                      value={payments()[seat()] ?? '0'}
                    />
                  </Show>
                )}
              </For>
            </div>
          }
          when={effectiveMode() === 'hanFu'}
        >
          <Show
            fallback={
              <p class="game-form-hint">
                {storedDetail?.source === 'calculator'
                  ? `${t().fuHan(storedDetail.fu, storedDetail.han)} ${String(storedDetail.honba)}${t().quickHonba}`
                  : ''}
              </p>
            }
            when={!calculatorEdit}
          >
            <div class="game-field-row">
              <PointsField
                autofocus
                label={t().hanField}
                onChange={setHanText}
                value={hanText()}
              />
              <PointsField
                label={t().fuField}
                onChange={setFuText}
                value={fuText()}
              />
              <Show when={editing}>
                <PointsField
                  label={t().honbaField}
                  onChange={setHonbaText}
                  value={honbaText()}
                />
              </Show>
            </div>
            <p class="game-form-hint">{t().quickYakumanHint}</p>
          </Show>
        </Show>

        <Show when={!calculatorEdit}>
          <div class="game-field-row">
            <Show when={editing}>
              <TextField
                label={t().roundField}
                onChange={setRoundText}
                placeholder="東1局"
                value={roundText()}
              />
            </Show>
            <PointsField
              label={t().riichiSticksField}
              onChange={setSticksText}
              value={sticksText()}
            />
          </div>
        </Show>

        <div class="flex flex-col gap-1.5 rounded-[var(--radius-md)] bg-[var(--surface-sunken)] p-2.5">
          <Show
            fallback={<p class="game-form-error">{previewError()}</p>}
            when={previewData()}
          >
            {data => (
              <>
                <p class="text-[13px] font-semibold">
                  {t().quickPreviewLabel}
                  {handDetailLabel(
                    data().detail,
                    locale(),
                    props.session.players,
                  )}
                </p>
                <div class="flex flex-wrap gap-1.5">
                  <For each={previewChips()}>
                    {chip => (
                      <span
                        class={cx(
                          'game-chip',
                          DELTA_CHIP_CLASS[deltaTone(chip.delta)],
                        )}
                      >
                        <span class="opacity-80">{chip.player.name}</span>
                        <span>{signedPoints(chip.delta)}</span>
                      </span>
                    )}
                  </For>
                </div>
              </>
            )}
          </Show>
        </div>

        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

/** Localized copy of a typed quick-hand rejection. */
function quickIssueText(caught: unknown, t: Messages): string {
  if (caught instanceof QuickHandError) {
    switch (caught.issue.code) {
      case 'noPayment':
        return t.quickNoPayment;
      case 'paymentNegative':
        return t.quickPaymentNegative;
      case 'potShort':
        return t.quickPotShort(caught.issue.need, caught.issue.pot);
    }
  }
  return caught instanceof Error ? caught.message : String(caught);
}

function requireInteger(text: string, name: string, t: Messages): number {
  const value = parseIntegerInput(text);
  if (value === undefined) {
    throw new Error(t.mustBeInteger(name));
  }
  return value;
}

function seatIndexById(
  session: Session,
  playerId: string | undefined,
  fallback: number,
): number {
  if (playerId !== undefined) {
    const index = session.players.findIndex(player => player.id === playerId);
    if (index !== -1) {
      return index;
    }
  }
  return fallback;
}

export default QuickHandDialog;
