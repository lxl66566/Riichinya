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
  newId,
  nextEntryCreatedAt,
  RIICHI_STICK_VALUE,
  type Session,
  type SessionEntry,
  sessionPot,
} from '../../../store/sessions';
import { getSettingsStore } from '../../../store/settings';
import { activeSessionId } from '../../game/active-session';
import { formatPoints, signedPoints } from '../../game/deltas';
import { handDetailLabel, riichiEntryLabel } from '../../game/entry-detail';
import { advanceRoundForHand } from '../../game/round-state';
import { describeStoreError } from '../../game/store-errors';
import {
  type StickDeclarer,
  applyBlockReason,
  applyHandBlockReason,
  handRecordDetail,
  missingStickCount,
  planPotSettlement,
  playerDeltas,
  potDeclarerIds,
  ruleName,
  seatDeltasForHand,
  sessionBlockReason,
  sessionSeats,
} from './apply-hand';
import {
  buildMultiRonWrite,
  clearStashedRons,
  multiRonBlockReason,
  multiRonPreview,
  nearestStashedHand,
  stashRon,
  stashedRonsFor,
  type StashedRon,
  unstashRon,
} from './multi-ron';

export interface ApplyHandDialogProps {
  hand: HandInput;
  interpretation: ScoreInterpretation;
  onClose: () => void;
  /**
   * Called after the entry lands, before the dialog closes; the page shows the
   * notice. A multi-winner batch passes how many hands the write carried.
   */
  onRecorded: (sessionName: string, batchCount?: number) => void;
}

function ApplyHandDialog(props: ApplyHandDialogProps): JSX.Element {
  const store = getSessionsStore();
  const settings = getSettingsStore();
  const t = useMessages();
  const sessions = store.value;
  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const [sessionId, setSessionId] = createSignal(
    untrack(() =>
      defaultSessionId(
        sessions(),
        props.hand.rule,
        locale(),
        activeSessionId(),
      ),
    ),
  );
  const [winnerSeat, setWinnerSeat] = createSignal<Direction>(
    untrack(() => props.hand.seatWind),
  );
  const [feedback, setFeedback] = createSignal<string>();
  const [declarerPicks, setDeclarerPicks] = createSignal<StickDeclarer[]>([]);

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
  const winnerSeatItem = createMemo(() =>
    seats().find(item => item.seat === winnerSeat()),
  );
  /** Hands of one discard with several winners: the stash plus the open hand. */
  const batchCandidates = createMemo<StashedRon[]>(() => {
    const sessionIdValue = sessionId();
    return sessionIdValue === ''
      ? []
      : [
          ...stashedRonsFor(sessionIdValue),
          {
            hand: props.hand,
            interpretation: props.interpretation,
            sessionId: sessionIdValue,
            winnerSeat: winnerSeat(),
          },
        ];
  });
  const batchMode = createMemo(() => {
    const session = selected();
    return session !== undefined && stashedRonsFor(session.id).length > 0;
  });
  const pendingStash = createMemo(() => {
    const session = selected();
    return session === undefined ? [] : stashedRonsFor(session.id);
  });
  const stashedLabel = (ron: StashedRon): string => {
    const winner = seats().find(item => item.seat === ron.winnerSeat);
    return handDetailLabel(
      handRecordDetail(ron.hand, ron.interpretation, {
        winnerPlayerId: winner?.player.id,
      }),
      locale(),
      selected()?.players ?? [],
    );
  };
  const missingCount = createMemo(() => {
    const session = selected();
    if (session === undefined) {
      return 0;
    }
    const hand = batchMode()
      ? nearestStashedHand(batchCandidates(), session)
      : props.hand;
    return hand === undefined ? 0 : (missingStickCount(hand, session) ?? 0);
  });
  const potOutcome = createMemo(() => {
    const session = selected();
    if (session === undefined) {
      return undefined;
    }
    const hand = batchMode()
      ? nearestStashedHand(batchCandidates(), session)
      : props.hand;
    return hand === undefined
      ? undefined
      : planPotSettlement(hand, session, declarerPicks());
  });
  const addedDeclarers = createMemo(() => {
    const outcome = potOutcome();
    if (outcome?.ok !== true) {
      return [];
    }
    return outcome.settlement.added.flatMap(seat => {
      const item = seats().find(entry => entry.seat === seat);
      return item === undefined ? [] : [item];
    });
  });
  /** Sticks already in the session pot and their recorded declarers. */
  const recordedDeclarers = createMemo(() => {
    const session = selected();
    if (session === undefined) {
      return [];
    }
    const before = sessionPot(session);
    if (before === 0) {
      return [];
    }
    const ids = potDeclarerIds(session);
    if (
      ids.length * RIICHI_STICK_VALUE !== before ||
      ids.some(id => id === undefined)
    ) {
      return [];
    }
    return ids.flatMap(id => {
      const item = seats().find(entry => entry.player.id === id);
      return item === undefined ? [] : [item];
    });
  });
  const blockReason = createMemo(() => {
    const session = selected();
    if (session === undefined) {
      return t().applyBlockSelectSession;
    }
    return batchMode()
      ? multiRonBlockReason(
          batchCandidates(),
          session,
          locale(),
          declarerPicks(),
        )
      : applyBlockReason(
          props.hand,
          session,
          winnerSeat(),
          locale(),
          declarerPicks(),
        );
  });
  /** Only the pot-free checks, so a hand can be stashed before declarers. */
  const stashBlockReason = createMemo(() => {
    const session = selected();
    if (session === undefined || props.hand.winMethod !== 'ron') {
      return t().applyBlockRonOnly;
    }
    // A winner may appear once; stashing a repeated seat would wedge the batch.
    if (pendingStash().some(item => item.winnerSeat === winnerSeat())) {
      return t().applyBlockWinnerDuplicate(seatLabel(winnerSeat(), locale()));
    }
    return applyHandBlockReason(props.hand, session, winnerSeat(), locale());
  });
  const entryDeltas = createMemo(() => {
    const session = selected();
    if (session === undefined || blockReason() !== undefined) {
      return undefined;
    }
    if (batchMode()) {
      return multiRonPreview(batchCandidates(), session, declarerPicks());
    }
    return playerDeltas(
      session,
      seatDeltasForHand(props.interpretation, winnerSeat(), props.hand.rule),
    );
  });
  /** Player change preview, including the riichi sticks this batch adds. */
  const deltas = createMemo(() => {
    const deltaById = entryDeltas();
    if (deltaById === undefined) {
      return undefined;
    }
    if (batchMode()) {
      // The multi-winner preview already carries every declaration deduction.
      return deltaById;
    }
    const net = { ...deltaById };
    for (const item of addedDeclarers()) {
      net[item.player.id] = (net[item.player.id] ?? 0) - RIICHI_STICK_VALUE;
    }
    return net;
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
    const outcome = potOutcome();
    if (outcome?.ok === true) {
      return {
        after: outcome.settlement.after,
        before: outcome.settlement.before,
      };
    }
    return { after: undefined, before: sessionPot(session) };
  });
  /** Preview line; a memo keeps it current while the dialog stays open. */
  const potText = createMemo(() => {
    const view = pot();
    if (view === undefined) {
      return undefined;
    }
    const { after, before } = view;
    return after === undefined || after === before
      ? t().applyPot(formatPoints(before))
      : t().applyPotAfter(formatPoints(before), formatPoints(after));
  });
  /** Recorded reading summary, so coinciding player deltas still show the reading. */
  const readingText = createMemo(() =>
    handDetailLabel(
      handRecordDetail(props.hand, props.interpretation),
      locale(),
    ),
  );
  const canSubmit = (): boolean =>
    selected() !== undefined && blockReason() === undefined;

  createEffect(() => {
    // A session switch can remove the current seat, e.g. 四麻 → 三麻.
    const list = seats();
    if (list.length > 0 && !list.some(item => item.seat === winnerSeat())) {
      setWinnerSeat(list[0]?.seat ?? 'east');
    }
  });

  const chooseSession = (id: string): void => {
    setSessionId(id);
    setDeclarerPicks([]);
    setFeedback(undefined);
  };

  const chooseWinner = (seat: Direction): void => {
    setWinnerSeat(seat);
    setFeedback(undefined);
  };

  const stashCurrent = (): void => {
    const session = selected();
    if (session === undefined || stashBlockReason() !== undefined) {
      return;
    }
    stashRon({
      hand: props.hand,
      interpretation: props.interpretation,
      sessionId: session.id,
      winnerSeat: winnerSeat(),
    });
    setFeedback(undefined);
  };

  const removeStash = (ron: StashedRon): void => {
    unstashRon(ron);
    setDeclarerPicks([]);
  };

  const clearBatch = (): void => {
    const session = selected();
    if (session !== undefined) {
      clearStashedRons(session.id);
    }
    setDeclarerPicks([]);
    setFeedback(undefined);
  };

  const missingIndexes = (): number[] =>
    Array.from({ length: missingCount() }, (_, index) => index);

  const chooseDeclarer = (index: number, declarer: StickDeclarer): void => {
    const count = missingCount();
    setDeclarerPicks(
      Array.from({ length: count }, (_, offset) =>
        offset === index ? declarer : (declarerPicks()[offset] ?? null),
      ),
    );
    setFeedback(undefined);
  };

  const submit = (): void => {
    const session = selected();
    if (session === undefined) {
      return;
    }
    try {
      if (batchMode()) {
        if (blockReason() !== undefined) {
          return;
        }
        // Pot declarations, every winner's hand entry and the one round
        // advance share one write; the stash clears only after it lands.
        const batchCount = batchCandidates().length;
        const { entries, patch } = buildMultiRonWrite(
          batchCandidates(),
          session,
          declarerPicks(),
        );
        store.addEntries(session.id, entries, patch);
        clearStashedRons(session.id);
        props.onRecorded(session.name, batchCount);
        props.onClose();
        return;
      }
      const deltaById = entryDeltas();
      const outcome = potOutcome();
      if (deltaById === undefined || outcome?.ok !== true) {
        return;
      }
      const winner = winnerSeatItem();
      if (winner === undefined) {
        return;
      }
      const discarderItem = discarder();
      // Riichi records sort before the hand that collects them from the pot.
      const base = nextEntryCreatedAt(session);
      const declarations: SessionEntry[] = [];
      for (const [offset, seat] of outcome.settlement.added.entries()) {
        const item = seats().find(entry => entry.seat === seat);
        if (item === undefined) {
          return;
        }
        declarations.push({
          createdAt: base + offset,
          deltas: { [item.player.id]: -RIICHI_STICK_VALUE },
          detail: { declarerPlayerId: item.player.id, source: 'riichi' },
          id: newId(),
          kind: 'riichi',
          label: riichiEntryLabel(item.player.name, 'zh'),
          potDelta: RIICHI_STICK_VALUE,
        });
      }
      const detail = handRecordDetail(
        props.hand,
        props.interpretation,
        {
          dealerPlayerId: session.dealerPlayerId,
          ...(props.hand.winMethod === 'ron' && discarderItem !== undefined
            ? { discarderPlayerId: discarderItem.player.id }
            : {}),
          winnerPlayerId: winner.player.id,
        },
        session.roundNumber,
      );
      // Pot declarations, the hand entry and the round advance share one write.
      store.addEntries(
        session.id,
        [
          ...declarations,
          {
            createdAt: base + declarations.length,
            deltas: deltaById,
            detail,
            id: newId(),
            kind: 'hand',
            // The stored label is the zh rendering of the same detail.
            label: handDetailLabel(detail, 'zh', session.players),
            potDelta: 0 - props.hand.riichiSticks * RIICHI_STICK_VALUE,
          },
        ],
        advanceRoundForHand(session, winner.player.id),
      );
      props.onRecorded(session.name);
      props.onClose();
    } catch (caught) {
      setFeedback(describeStoreError(caught, locale()));
    }
  };

  return (
    <Dialog
      actions={
        <>
          <Button onClick={props.onClose} variant="ghost">
            {t().cancel}
          </Button>
          <Show when={batchMode()}>
            <Button onClick={clearBatch} variant="ghost">
              {t().applyStashCancel}
            </Button>
          </Show>
          <Show when={props.hand.winMethod === 'ron'}>
            <Button
              disabled={stashBlockReason() !== undefined}
              onClick={stashCurrent}
              variant="ghost"
            >
              {t().applyStashAction}
            </Button>
          </Show>
          <Button disabled={!canSubmit()} onClick={submit}>
            {batchMode()
              ? t().applyRecordTogether(batchCandidates().length)
              : t().applyTitle}
          </Button>
        </>
      }
      onClose={props.onClose}
      open
      title={t().applyTitle}
    >
      <div class="flex max-h-[62dvh] flex-col gap-3.5 overflow-y-auto">
        <div class="rounded-[var(--radius-md)] bg-[var(--surface-sunken)] p-2.5">
          <span class="text-[13px] font-semibold">{readingText()}</span>
        </div>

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
              class="ui-field"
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
              class="ui-field"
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
                    {item.player.id === selected()?.dealerPlayerId
                      ? `（${t().dealerShort}）`
                      : ''}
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

          <Show when={batchMode()}>
            <div class="flex min-w-0 flex-col gap-1.5">
              <span class="text-[13px] text-[var(--text-muted)]">
                {t().applyStashSection}
              </span>
              <For each={pendingStash()}>
                {ron => (
                  <div class="flex items-center justify-between gap-2 rounded-[var(--radius-md)] bg-[var(--surface-sunken)] px-2.5 py-1.5">
                    <span class="min-w-0 truncate text-[13px]">
                      {stashedLabel(ron)}
                    </span>
                    <Button
                      aria-label={t().applyStashRemove}
                      onClick={() => {
                        removeStash(ron);
                      }}
                      size="sm"
                      variant="ghost"
                    >
                      {t().applyStashRemove}
                    </Button>
                  </div>
                )}
              </For>
            </div>
          </Show>

          <Show when={missingCount() > 0}>
            <div class="flex min-w-0 flex-col gap-1.5">
              <span class="text-[13px] text-[var(--text-muted)]">
                {t().riichiDeclarers}
              </span>
              <div class="flex flex-wrap items-center gap-1.5">
                <For each={missingIndexes()}>
                  {index => (
                    <label class="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                      <Show when={missingCount() > 1}>
                        <span>{String(index + 1)}.</span>
                      </Show>
                      <select
                        aria-label={
                          missingCount() > 1
                            ? t().riichiDeclarerAt(index + 1)
                            : t().riichiDeclarers
                        }
                        class="ui-field text-xs"
                        onChange={event => {
                          const seat = seats().find(
                            item => item.seat === event.currentTarget.value,
                          );
                          chooseDeclarer(index, seat?.seat ?? null);
                        }}
                        value={declarerPicks()[index] ?? ''}
                      >
                        <option value="">{t().riichiDeclarerUnset}</option>
                        <For each={seats()}>
                          {item => (
                            <option value={item.seat}>
                              {seatLabel(item.seat, locale())}{' '}
                              {item.player.name}
                            </option>
                          )}
                        </For>
                      </select>
                    </label>
                  )}
                </For>
              </div>
            </div>
          </Show>

          {/* Read-only pot info; edits belong in the calculator or round state. */}
          <Show when={potText()}>
            {text => <p class="text-xs text-[var(--text-muted)]">{text()}</p>}
          </Show>

          <Show when={addedDeclarers().length > 0}>
            <p class="text-xs text-[var(--text-muted)]">
              {t().applyAddRiichi(
                addedDeclarers()
                  .map(
                    item =>
                      `${seatLabel(item.seat, locale())} ${item.player.name}`,
                  )
                  .join('、'),
              )}
            </p>
          </Show>

          <Show when={recordedDeclarers().length > 0}>
            <p class="text-xs text-[var(--text-muted)]">
              {t().applyRecordedRiichi(
                recordedDeclarers()
                  .map(
                    item =>
                      `${seatLabel(item.seat, locale())} ${item.player.name}`,
                  )
                  .join('、'),
              )}
            </p>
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
          {message => (
            <p class="text-[13px] text-[var(--danger)]" role="alert">
              {message()}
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
  activeId: string | undefined,
): string {
  const active = sessions.find(session => session.id === activeId);
  if (active && sessionBlockReason(active, rule, locale) === undefined) {
    return active.id;
  }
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
