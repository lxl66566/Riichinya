/** Picks a session and seat, then appends the scored hand to its entry log. */
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  untrack,
  type JSX,
} from 'solid-js';

import { routeHash } from '../../../app/router';
import Button from '../../../components/ui/Button';
import Dialog from '../../../components/ui/Dialog';
import type {
  Direction,
  HandInput,
  RuleKind,
  ScoreInterpretation,
} from '../../../core/types';
import { messagesFor } from '../../../i18n/messages';
import { seatLabel } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import {
  getSessionsStore,
  RIICHI_STICK_VALUE,
  type Session,
  sessionPot,
  newId,
} from '../../../store/sessions';
import { getSettingsStore } from '../../../store/settings';
import { formatPoints, signedPoints } from '../../game/deltas';
import { handDetailLabel } from '../../game/entry-detail';
import { describeStoreError } from '../../game/store-errors';
import {
  applyBlockReason,
  handRecordDetail,
  playerDeltas,
  ruleName,
  seatDeltasForHand,
  sessionBlockReason,
  sessionSeats,
} from './apply-hand';

export interface ApplyHandDialogProps {
  hand: HandInput;
  interpretation: ScoreInterpretation;
  onClose: () => void;
}

interface Feedback {
  text: string;
  tone: 'danger' | 'success';
}

function ApplyHandDialog(props: ApplyHandDialogProps): JSX.Element {
  const store = getSessionsStore();
  const settings = getSettingsStore();
  const t = useMessages();
  const sessions = store.value;
  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const [sessionId, setSessionId] = createSignal(
    untrack(() => defaultSessionId(sessions(), props.hand.rule, locale())),
  );
  const [winnerSeat, setWinnerSeat] = createSignal<Direction>(
    untrack(() => props.hand.seatWind),
  );
  const [feedback, setFeedback] = createSignal<Feedback>();
  const [recorded, setRecorded] = createSignal(false);

  const selected = createMemo<Session | undefined>(() =>
    sessions().find(session => session.id === sessionId()),
  );
  const seats = createMemo(() => {
    const session = selected();
    return session === undefined ? [] : sessionSeats(session);
  });
  const discarder = createMemo(() =>
    seats().find(item => item.seat === props.hand.from),
  );
  const blockReason = createMemo(() => {
    const session = selected();
    return session === undefined
      ? t().applyBlockSelectSession
      : applyBlockReason(props.hand, session, winnerSeat(), locale());
  });
  const deltas = createMemo(() => {
    const session = selected();
    return session === undefined || blockReason() !== undefined
      ? undefined
      : playerDeltas(
          session,
          seatDeltasForHand(
            props.interpretation,
            winnerSeat(),
            props.hand.rule,
          ),
        );
  });
  const preview = createMemo(() => {
    const session = selected();
    const deltaById = deltas();
    if (session === undefined || deltaById === undefined) {
      return [];
    }
    return session.players.map(player => ({
      delta: deltaById[player.id] ?? 0,
      player,
    }));
  });
  const pot = createMemo(() => {
    const session = selected();
    if (session === undefined) {
      return undefined;
    }
    const before = sessionPot(session);
    return {
      after: before - props.hand.riichiSticks * RIICHI_STICK_VALUE,
      before,
    };
  });
  const canSubmit = (): boolean =>
    selected() !== undefined && blockReason() === undefined && !recorded();

  createEffect(() => {
    // A session switch can remove the current seat, e.g. 四麻 → 三麻.
    const list = seats();
    if (list.length > 0 && !list.some(item => item.seat === winnerSeat())) {
      setWinnerSeat(list[0]?.seat ?? 'east');
    }
  });

  const chooseSession = (id: string): void => {
    setSessionId(id);
    setFeedback(undefined);
    setRecorded(false);
  };

  const chooseWinner = (seat: Direction): void => {
    setWinnerSeat(seat);
    setFeedback(undefined);
    setRecorded(false);
  };

  const submit = (): void => {
    const session = selected();
    const deltaById = deltas();
    if (session === undefined || deltaById === undefined) {
      return;
    }
    try {
      const detail = handRecordDetail(props.hand, props.interpretation);
      store.addEntry(session.id, {
        createdAt: Date.now(),
        deltas: deltaById,
        detail,
        id: newId(),
        kind: 'hand',
        // The stored label is the zh rendering of the same detail.
        label: handDetailLabel(detail, 'zh'),
        potDelta: 0 - props.hand.riichiSticks * RIICHI_STICK_VALUE,
      });
      setRecorded(true);
      setFeedback({
        text: t().applyRecorded(session.name),
        tone: 'success',
      });
    } catch (caught) {
      setFeedback({
        text: describeStoreError(caught, locale()),
        tone: 'danger',
      });
    }
  };

  return (
    <Dialog
      actions={
        <>
          <Button onClick={props.onClose} variant="ghost">
            {recorded() ? t().close : t().cancel}
          </Button>
          <Button disabled={!canSubmit()} onClick={submit}>
            {t().applyTitle}
          </Button>
        </>
      }
      onClose={props.onClose}
      open
      title={t().applyTitle}
    >
      <div class="flex max-h-[62dvh] flex-col gap-3.5 overflow-y-auto">
        <Show
          fallback={
            <p class="text-sm text-[var(--text-muted)]">
              {t().applyNoSessionsBefore}
              <a
                class="text-[var(--accent)] underline"
                href={routeHash('game')}
              >
                {t().applyNoSessionsLink}
              </a>
              {t().applyNoSessionsAfter}
            </p>
          }
          when={sessions().length > 0}
        >
          <label class="flex min-w-0 flex-col gap-1.5">
            <span class="text-[13px] text-[var(--text-muted)]">
              {t().applySessionField}
            </span>
            <select
              class="box-border min-h-[var(--touch-target)] w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-2"
              onChange={event => {
                chooseSession(event.currentTarget.value);
              }}
              value={sessionId()}
            >
              <option value="">{t().applySelectSession}</option>
              <For each={sessions()}>
                {session => (
                  <option value={session.id}>
                    {sessionOptionText(session, props.hand.rule, locale())}
                  </option>
                )}
              </For>
            </select>
          </label>

          <label class="flex min-w-0 flex-col gap-1.5">
            <span class="text-[13px] text-[var(--text-muted)]">
              {t().applyWinnerField}
            </span>
            <select
              class="box-border min-h-[var(--touch-target)] w-full rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 py-2"
              disabled={selected() === undefined}
              onChange={event => {
                const seat = seats().find(
                  item => item.seat === event.currentTarget.value,
                );
                if (seat !== undefined) {
                  chooseWinner(seat.seat);
                }
              }}
              value={winnerSeat()}
            >
              <For each={seats()}>
                {item => (
                  <option value={item.seat}>
                    {seatLabel(item.seat, locale())} {item.player.name}
                  </option>
                )}
              </For>
            </select>
          </label>

          <p class="text-xs text-[var(--text-muted)]">
            <Show
              fallback={t().applyNoDiscarder}
              when={props.hand.winMethod === 'ron'}
            >
              <Show fallback={t().applyDiscarderMissing} when={discarder()}>
                {item =>
                  t().applyDiscarder(
                    seatLabel(item().seat, locale()),
                    item().player.name,
                  )
                }
              </Show>
            </Show>
          </p>

          <Show when={pot()}>
            {value => (
              <p class="text-xs text-[var(--text-muted)]">
                {value().after === value().before
                  ? t().applyPot(formatPoints(value().before))
                  : t().applyPotAfter(
                      formatPoints(value().before),
                      formatPoints(value().after),
                    )}
              </p>
            )}
          </Show>

          <Show when={blockReason()}>
            {reason => (
              <p
                class="rounded-[var(--radius-md)] border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-[13px] text-[var(--danger)]"
                role="alert"
              >
                {reason()}
              </p>
            )}
          </Show>

          <Show when={preview().length > 0}>
            <div
              aria-label={t().resultShares}
              class="flex flex-wrap gap-1.5 rounded-[var(--radius-md)] bg-[var(--surface-sunken)] p-2.5"
            >
              <For each={preview()}>
                {item => (
                  <span class="inline-flex items-baseline gap-1 rounded-[var(--radius-pill)] bg-[var(--surface-raised)] px-2 py-[3px] text-xs tabular-nums">
                    <span class="opacity-80">{item.player.name}</span>
                    <span>{signedPoints(item.delta)}</span>
                  </span>
                )}
              </For>
            </div>
          </Show>
        </Show>

        <Show when={feedback()}>
          {value => (
            <p
              class={
                value().tone === 'danger'
                  ? 'text-[13px] text-[var(--danger)]'
                  : 'text-[13px] text-[var(--success)]'
              }
              role={value().tone === 'danger' ? 'alert' : 'status'}
            >
              {value().text}
            </p>
          )}
        </Show>
      </div>
    </Dialog>
  );
}

function defaultSessionId(
  sessions: readonly Session[],
  rule: RuleKind,
  locale: 'ja' | 'zh',
): string {
  return (
    (
      sessions.find(
        session => sessionBlockReason(session, rule, locale) === undefined,
      ) ?? sessions[0]
    )?.id ?? ''
  );
}

function playerCount(locale: 'ja' | 'zh', count: number): string {
  return messagesFor(locale).playerCount(count);
}

function sessionOptionText(
  session: Session,
  rule: RuleKind,
  locale: 'ja' | 'zh',
): string {
  const blocked =
    sessionBlockReason(session, rule, locale) === undefined
      ? ''
      : messagesFor(locale).applyBlockedTag;
  return `${session.name} · ${ruleName(session.rule, locale)} · ${playerCount(locale, session.players.length)}${blocked}`;
}

export default ApplyHandDialog;
