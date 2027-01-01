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
import type { Messages } from '../../i18n/messages';
import { useLocale, useMessages } from '../../i18n/use-messages';
import {
  dealerSeatIndex,
  type QuickDrawDetail,
  type Session,
  type SessionEntry,
  type SessionStatePatch,
  sessionPot,
} from '../../store/sessions';
import {
  DELTA_CHIP_CLASS,
  deltaTone,
  parseIntegerInput,
  potText,
  signedPoints,
} from './deltas';
import { drawSplitDeltas } from './draw-quick';
import { drawDetailLabel } from './entry-detail';
import type { EntryDraft } from './EntryDialog';
import { PointsField, TextField } from './Fields';
import { toPlayerDeltas } from './hand-quick';
import { drawRoundPatch, roundLabelText } from './round-state';

export interface QuickDrawDialogProps {
  /** Present when editing a draw record that carries tenpai roles. */
  entry?: SessionEntry;
  onClose: () => void;
  /** Returns an error message, or undefined when the store accepted the entry. */
  onSubmit: (draft: EntryDraft) => string | undefined;
  session: Session;
}

type PreviewResult = QuickDrawPreview | { error: string };

interface QuickDrawPreview {
  deltas: number[];
  detail: QuickDrawDetail;
  patch: SessionStatePatch;
  renchan: boolean;
}

/**
 * Records an exhaustive draw: picking the tenpai seats fills the standard
 * noten split, and one submit stores the entry and advances the round —
 * the dealer repeats the hand when tenpai and rotates when not.
 */
function QuickDrawDialog(props: QuickDrawDialogProps): JSX.Element {
  const t = useMessages();
  const locale = useLocale();
  const stored = untrack(() => props.entry);
  const storedDetail =
    stored?.detail?.source === 'quick-draw' ? stored.detail : undefined;
  const editing = stored !== undefined;

  const initialTenpai = untrack(() => {
    const ids = new Set(storedDetail?.tenpaiPlayerIds ?? []);
    return new Set(
      props.session.players
        .filter(player => ids.has(player.id))
        .map(player => player.id),
    );
  });
  const [tenpai, setTenpai] = createSignal<ReadonlySet<string>>(initialTenpai);
  const [roundText, setRoundText] = createSignal(
    untrack(() =>
      storedDetail !== undefined
        ? storedDetail.roundText
        : roundLabelText(props.session),
    ),
  );
  const [honbaText, setHonbaText] = createSignal(
    untrack(() =>
      storedDetail !== undefined
        ? String(storedDetail.honba)
        : String(props.session.honba),
    ),
  );
  const [error, setError] = createSignal('');

  const toggleTenpai = (playerId: string) => {
    setTenpai(previous => {
      const next = new Set(previous);
      if (next.has(playerId)) {
        next.delete(playerId);
      } else {
        next.add(playerId);
      }
      return next;
    });
  };

  const preview = createMemo<PreviewResult>(() => {
    try {
      const honbaValue = editing
        ? requireInteger(honbaText(), t().honbaField, t())
        : props.session.honba;
      if (honbaValue < 0) {
        throw new Error(t().quickHonbaNegative);
      }
      const tenpaiIds = props.session.players
        .filter(player => tenpai().has(player.id))
        .map(player => player.id);
      const tenpaiSeats = props.session.players.flatMap((player, seat) =>
        tenpai().has(player.id) ? [seat] : [],
      );
      const deltas = drawSplitDeltas({
        playerCount: props.session.players.length,
        tenpaiSeats,
      });
      const detail: QuickDrawDetail = {
        honba: honbaValue,
        roundText: roundText().trim(),
        source: 'quick-draw',
        tenpaiPlayerIds: tenpaiIds,
      };
      const renchan = tenpaiIds.includes(props.session.dealerPlayerId);
      return {
        deltas,
        detail,
        // A new draw advances the round in the same write; edits never do.
        patch: drawRoundPatch(props.session, renchan),
        renchan,
      };
    } catch (caught) {
      return {
        error: caught instanceof Error ? caught.message : String(caught),
      };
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
  const tenpaiNames = createMemo(() =>
    props.session.players
      .filter(player => tenpai().has(player.id))
      .map(player => player.name),
  );
  const nextHand = createMemo(() => {
    const data = previewData();
    if (data === undefined) {
      return undefined;
    }
    const dealerId = data.patch.dealerPlayerId ?? props.session.dealerPlayerId;
    const dealer = props.session.players.find(player => player.id === dealerId);
    return {
      advance: data.renchan ? t().roundStateRenchan : t().roundStateRotate,
      dealer: dealer?.name ?? '',
      honba: data.patch.honba ?? props.session.honba,
    };
  });

  // A store rejection describes the input as it was submitted; any later edit
  // makes it stale, and the preview reports live errors already.
  createEffect(() => {
    tenpai();
    roundText();
    honbaText();
    setError('');
  });

  const submit = () => {
    const data = previewData();
    if (data === undefined) {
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
      kind: 'draw',
      label: drawDetailLabel(
        data.detail,
        'zh',
        tenpaiNames(),
        props.session.players.length,
      ),
      potDelta: 0,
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
            {editing ? t().save : t().recordDrawButton}
          </Button>
        </>
      }
      onClose={props.onClose}
      onSubmit={submit}
      open
      title={editing ? t().editEntryTitle : t().quickDrawTitle}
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
          <span class="game-field-label">{t().quickDrawTenpaiField}</span>
          <div
            aria-label={t().quickDrawTenpaiField}
            class="ui-segmented"
            role="group"
          >
            <For each={props.session.players}>
              {player => (
                <button
                  aria-pressed={tenpai().has(player.id)}
                  class="ui-segmented-item"
                  onClick={() => {
                    toggleTenpai(player.id);
                  }}
                  type="button"
                >
                  {player.name}
                </button>
              )}
            </For>
          </div>
          <p class="game-form-hint">{t().quickDrawSplitHint}</p>
        </div>

        <Show when={editing}>
          <div class="game-field-row">
            <TextField
              label={t().roundField}
              onChange={setRoundText}
              placeholder="東1局"
              value={roundText()}
            />
            <PointsField
              label={t().honbaField}
              onChange={setHonbaText}
              value={honbaText()}
            />
          </div>
        </Show>

        <Show when={sessionPot(props.session) > 0}>
          <p class="game-form-hint">
            {t().quickDrawPotHint(potText(props.session))}
          </p>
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
                  {drawDetailLabel(
                    data().detail,
                    locale(),
                    tenpaiNames(),
                    props.session.players.length,
                  )}
                </p>
                <div class="flex flex-wrap gap-1.5">
                  <For each={props.session.players}>
                    {(player, seat) => (
                      <span
                        class={cx(
                          'game-chip',
                          DELTA_CHIP_CLASS[
                            deltaTone(data().deltas[seat()] ?? 0)
                          ],
                        )}
                      >
                        <span class="opacity-80">{player.name}</span>
                        <span>{signedPoints(data().deltas[seat()] ?? 0)}</span>
                      </span>
                    )}
                  </For>
                </div>
                <Show when={!editing ? nextHand() : undefined}>
                  {next => (
                    <p class="text-xs text-[var(--text-muted)]">
                      {t().quickDrawNextHand(
                        next().advance,
                        next().dealer,
                        next().honba,
                      )}
                    </p>
                  )}
                </Show>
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

function requireInteger(text: string, name: string, t: Messages): number {
  const value = parseIntegerInput(text);
  if (value === undefined) {
    throw new Error(t.mustBeInteger(name));
  }
  return value;
}

export default QuickDrawDialog;
