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
} from '../../../store/sessions';
import { getSettingsStore } from '../../../store/settings';
import { formatPoints, signedPoints } from '../../game/deltas';
import {
  applyBlockReason,
  handRecordLabel,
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
  const preview = createMemo(() => {
    const session = selected();
    if (session === undefined || blockReason() !== undefined) {
      return [];
    }
    const deltas = playerDeltas(
      session,
      seatDeltasForHand(props.interpretation, winnerSeat(), props.hand.rule),
    );
    return session.players.map(player => ({
      delta: deltas[player.id] ?? 0,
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
    if (session === undefined || blockReason() !== undefined) {
      return;
    }
    try {
      store.addEntry(session.id, {
        createdAt: Date.now(),
        deltas: playerDeltas(
          session,
          seatDeltasForHand(
            props.interpretation,
            winnerSeat(),
            props.hand.rule,
          ),
        ),
        id: crypto.randomUUID(),
        kind: 'hand',
        label: handRecordLabel(props.hand, props.interpretation),
        potDelta: 0 - props.hand.riichiSticks * RIICHI_STICK_VALUE,
      });
      setRecorded(true);
      setFeedback({
        text: t().applyRecorded(session.name),
        tone: 'success',
      });
    } catch (caught) {
      setFeedback({
        text: caught instanceof Error ? caught.message : String(caught),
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
      <div class="calc-apply">
        <Show
          fallback={
            <p class="calc-apply-empty">
              {t().applyNoSessionsBefore}
              <a href={routeHash('game')}>{t().applyNoSessionsLink}</a>
              {t().applyNoSessionsAfter}
            </p>
          }
          when={sessions().length > 0}
        >
          <label class="calc-field">
            <span class="calc-field-label">{t().applySessionField}</span>
            <select
              class="calc-select"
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

          <label class="calc-field">
            <span class="calc-field-label">{t().applyWinnerField}</span>
            <select
              class="calc-select"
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

          <p class="calc-apply-line">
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
              <p class="calc-apply-line">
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
              <p class="calc-apply-reason" role="alert">
                {reason()}
              </p>
            )}
          </Show>

          <Show when={preview().length > 0}>
            <div aria-label={t().resultShares} class="calc-apply-preview">
              <For each={preview()}>
                {item => (
                  <span class="calc-apply-chip">
                    <span class="calc-apply-chip-name">{item.player.name}</span>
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
                  ? 'calc-apply-feedback calc-apply-feedback--danger'
                  : 'calc-apply-feedback calc-apply-feedback--success'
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
