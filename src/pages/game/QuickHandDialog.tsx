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
  RIICHI_STICK_VALUE,
  type Session,
  sessionPot,
  type QuickHandDetail,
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
  toPlayerDeltas,
} from './hand-quick';

export interface QuickHandDialogProps {
  onClose: () => void;
  /** Returns an error message, or undefined when the store accepted the entry. */
  onSubmit: (draft: EntryDraft) => string | undefined;
  session: Session;
}

type PaymentMode = 'hanFu' | 'manual';

type PreviewResult = QuickHandPreview | { error: string };

interface QuickHandPreview {
  deltas: number[];
  detail: QuickHandDetail;
  potDelta: number;
}

/** Adds a hand from the table without opening the full calculator. */
function QuickHandDialog(props: QuickHandDialogProps): JSX.Element {
  const t = useMessages();
  const locale = useLocale();
  const [winnerSeat, setWinnerSeat] = createSignal(0);
  const [dealerSeat, setDealerSeat] = createSignal(0);
  const [method, setMethod] = createSignal<WinMethod>('ron');
  const [mode, setMode] = createSignal<PaymentMode>('hanFu');
  const [discarderSeat, setDiscarderSeat] = createSignal(1);
  const [hanText, setHanText] = createSignal('3');
  const [fuText, setFuText] = createSignal('30');
  const [honbaText, setHonbaText] = createSignal('0');
  const [sticksText, setSticksText] = createSignal('0');
  const [round, setRound] = createSignal('東1局');
  const [payments, setPayments] = createSignal<string[]>(
    untrack(() => props.session.players.map(() => '0')),
  );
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
      const sticks = requireInteger(sticksText(), t().riichiSticks, t());
      assertPotCovers(sticks, sessionPot(props.session));
      const potDelta = 0 - sticks * RIICHI_STICK_VALUE;
      const labelInput = {
        dealerSeat: dealer,
        honba: 0,
        round: round(),
        winMethod: method(),
        winnerSeat: winner,
      };
      if (mode() === 'manual') {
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
      const honba = requireInteger(honbaText(), t().honbaField, t());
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
      if (honba < 0) {
        throw new Error(t().quickHonbaNegative);
      }
      const common = {
        dealerSeat: dealer,
        fu,
        han,
        honba,
        riichiSticks: sticks,
        rule: props.session.rule,
        winnerSeat: winner,
      };
      const deltas =
        method() === 'ron'
          ? hanFuDeltas({
              ...common,
              discarderSeat: discarderSeat(),
              winMethod: 'ron',
            })
          : hanFuDeltas({ ...common, winMethod: 'tsumo' });
      return {
        deltas,
        detail: handDetail({ ...labelInput, fu, han, honba }),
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
      label: handDetailLabel(data.detail, 'zh'),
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
          <Button disabled={previewData() === undefined} onClick={submit}>
            {t().recordHandButton}
          </Button>
        </>
      }
      onClose={props.onClose}
      open
      title={t().quickHandTitle}
    >
      <div class="game-form">
        <div class="game-field">
          <span class="game-field-label">{t().winnerField}</span>
          <SegmentedControl
            label={t().winnerField}
            onChange={chooseWinner}
            options={seatOptions()}
            value={String(winnerSeat())}
          />
        </div>
        <div class="game-field">
          <span class="game-field-label">{t().methodField}</span>
          <SegmentedControl
            label={t().winMethodField}
            onChange={setMethod}
            options={methodOptions()}
            value={method()}
          />
        </div>
        <div class="game-field">
          <span class="game-field-label">{t().entryModeField}</span>
          <SegmentedControl
            label={t().entryModeField}
            onChange={setMode}
            options={modeOptions()}
            value={mode()}
          />
        </div>
        <div class="game-field">
          <span class="game-field-label">{t().shareDealer}</span>
          <SegmentedControl
            label={t().shareDealer}
            onChange={value => {
              setDealerSeat(Number(value));
            }}
            options={seatOptions()}
            value={String(dealerSeat())}
          />
        </div>
        <Show when={method() === 'ron'}>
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
          when={mode() === 'hanFu'}
        >
          <div class="game-field-row">
            <PointsField
              label={t().hanField}
              onChange={setHanText}
              value={hanText()}
            />
            <PointsField
              label={t().fuField}
              onChange={setFuText}
              value={fuText()}
            />
            <PointsField
              label={t().honbaField}
              onChange={setHonbaText}
              value={honbaText()}
            />
          </div>
          <p class="game-form-hint">{t().quickYakumanHint}</p>
        </Show>

        <div class="game-field-row">
          <TextField
            label={t().roundField}
            onChange={setRound}
            placeholder="東1局"
            value={round()}
          />
          <PointsField
            label={t().riichiSticksField}
            onChange={setSticksText}
            value={sticksText()}
          />
        </div>

        <div class="flex flex-col gap-1.5 rounded-[var(--radius-md)] bg-[var(--surface-sunken)] p-2.5">
          <Show
            fallback={<p class="game-form-error">{previewError()}</p>}
            when={previewData()}
          >
            {data => (
              <>
                <p class="text-[13px] font-semibold">
                  {t().quickPreviewLabel}
                  {handDetailLabel(data().detail, locale())}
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

export default QuickHandDialog;
