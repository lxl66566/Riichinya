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
  ScoreInterpretation,
  RuleKind,
} from '../../../core/types';
import {
  getSessionsStore,
  RIICHI_STICK_VALUE,
  type Session,
  sessionPot,
} from '../../../store/sessions';
import { formatPoints, signedPoints } from '../../game/deltas';
import { SEAT_LABELS } from '../input/hand';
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
  const sessions = store.value;
  const [sessionId, setSessionId] = createSignal(
    untrack(() => defaultSessionId(sessions(), props.hand.rule)),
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
      ? '请选择对局。'
      : applyBlockReason(props.hand, session, winnerSeat());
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
      setFeedback({ text: `已记入「${session.name}」。`, tone: 'success' });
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
            {recorded() ? '关闭' : '取消'}
          </Button>
          <Button disabled={!canSubmit()} onClick={submit}>
            记入牌局
          </Button>
        </>
      }
      onClose={props.onClose}
      open
      title="记入牌局"
    >
      <div class="calc-apply">
        <Show
          fallback={
            <p class="calc-apply-empty">
              还没有对局。先到
              <a href={routeHash('game')}>对局记分</a>
              新建一桌。
            </p>
          }
          when={sessions().length > 0}
        >
          <label class="calc-field">
            <span class="calc-field-label">对局</span>
            <select
              class="calc-select"
              onChange={event => {
                chooseSession(event.currentTarget.value);
              }}
              value={sessionId()}
            >
              <option value="">选择对局</option>
              <For each={sessions()}>
                {session => (
                  <option value={session.id}>
                    {sessionOptionText(session, props.hand.rule)}
                  </option>
                )}
              </For>
            </select>
          </label>

          <label class="calc-field">
            <span class="calc-field-label">和了者</span>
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
                    {SEAT_LABELS[item.seat]} {item.player.name}
                  </option>
                )}
              </For>
            </select>
          </label>

          <p class="calc-apply-line">
            <Show
              fallback={'自摸，没有放铳者。'}
              when={props.hand.winMethod === 'ron'}
            >
              <Show fallback={'放铳者不在该对局中。'} when={discarder()}>
                {item =>
                  `放铳者：${SEAT_LABELS[item().seat]} ${item().player.name}`
                }
              </Show>
            </Show>
          </p>

          <Show when={pot()}>
            {value => (
              <p class="calc-apply-line">
                供托 {formatPoints(value().before)}
                {value().after === value().before
                  ? ''
                  : `，记入后 ${formatPoints(value().after)}`}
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
            <div aria-label="点数变化预览" class="calc-apply-preview">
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
): string {
  return (
    (
      sessions.find(
        session => sessionBlockReason(session, rule) === undefined,
      ) ?? sessions[0]
    )?.id ?? ''
  );
}

function sessionOptionText(session: Session, rule: RuleKind): string {
  const blocked =
    sessionBlockReason(session, rule) === undefined ? '' : ' · 不可记入';
  return `${session.name} · ${ruleName(session.rule)} · ${String(session.players.length)}人${blocked}`;
}

export default ApplyHandDialog;
