/**
 * Multi-winner ron (一炮多响) recording for the calculator-to-session bridge.
 * One discard with several winners lands as N single-winner hand entries in one
 * atomic `addEntries` write: the winner nearest the discarder in turn order
 * claims the whole stick pot and the honba, every other winner receives the
 * plain ron amount, and one round patch advances the hand a single step. Scored
 * hands wait in a page-level stash until every winner is scored, so the whole
 * hand shares one write.
 */
import { createSignal } from 'solid-js';

import { honbaBonus } from '../../../core/payments';
import type {
  Direction,
  HandInput,
  RuleKind,
  ScoreInterpretation,
  SeatDeltas,
} from '../../../core/types';
import type { Locale } from '../../../i18n/locale';
import { messagesFor } from '../../../i18n/messages';
import { seatLabel } from '../../../i18n/terms';
import {
  newId,
  nextEntryCreatedAt,
  RIICHI_STICK_VALUE,
  type Session,
  type SessionEntry,
  type SessionStatePatch,
} from '../../../store/sessions';
import { handDetailLabel, riichiEntryLabel } from '../../game/entry-detail';
import { advanceRoundForWinners } from '../../game/round-state';
import {
  applyHandBlockReason,
  handRecordDetail,
  playerDeltas,
  planPotSettlement,
  potBlockReason,
  seatDeltasForHand,
  sessionSeats,
  type SessionSeat,
  type StickDeclarer,
} from './apply-hand';

/** One scored ron hand waiting for the remaining winners of its discard. */
export interface StashedRon {
  hand: HandInput;
  interpretation: ScoreInterpretation;
  sessionId: string;
  /** Winner chosen in the apply dialog; the input seat wind must match. */
  winnerSeat: Direction;
}

/** Page-level stash: survives route switches, not reloads. */
const [stash, setStash] = createSignal<readonly StashedRon[]>([]);

/**
 * Entries and the round patch of one multi-winner write. Winners are written
 * nearest the discarder first, so the stick pot leaves on the first hand
 * entry; the later entries take no pot and no honba. Assumes
 * `multiRonBlockReason` passed.
 */
export function buildMultiRonWrite(
  candidates: readonly StashedRon[],
  session: Session,
  declarerPicks: readonly StickDeclarer[],
): { entries: SessionEntry[]; patch: SessionStatePatch | undefined } {
  const nearest = nearestCandidate(candidates, session);
  if (nearest === undefined) {
    throw new RangeError('multi-ron without candidates');
  }
  const discarderSeat = nearest.hand.from;
  if (discarderSeat === undefined) {
    throw new RangeError('multi-ron without a discarder');
  }
  const ordered = winnersNearestFirst(
    session.rule,
    discarderSeat,
    candidates.map(candidate => candidate.winnerSeat),
  );
  const base = nextEntryCreatedAt(session);
  const entries: SessionEntry[] = [];
  // Riichi records sort before the hand that collects them from the pot.
  const outcome = planPotSettlement(nearest.hand, session, declarerPicks);
  if (!outcome.ok) {
    throw new RangeError('multi-ron pot does not settle');
  }
  const seats = sessionSeats(session);
  const seatItem = (seat: Direction): SessionSeat => {
    const item = seats.find(entry => entry.seat === seat);
    if (item === undefined) {
      throw new RangeError(`seat ${seat} is not in the session`);
    }
    return item;
  };
  for (const declarerSeat of outcome.settlement.added) {
    const item = seatItem(declarerSeat);
    entries.push({
      createdAt: 0,
      deltas: { [item.player.id]: -RIICHI_STICK_VALUE },
      detail: { declarerPlayerId: item.player.id, source: 'riichi' },
      id: newId(),
      kind: 'riichi',
      label: riichiEntryLabel(item.player.name, 'zh'),
      potDelta: RIICHI_STICK_VALUE,
    });
  }
  ordered.forEach((winnerSeat, index) => {
    const candidate = candidates.find(item => item.winnerSeat === winnerSeat);
    if (candidate === undefined) {
      throw new RangeError(`multi-ron winner ${winnerSeat} has no hand`);
    }
    entries.push(handEntry(candidate, session, winnerSeat, index === 0));
  });
  // One shared timestamp base orders declarations before hands and the pot
  // claim before the plain receipts, matching the pot replay.
  return {
    entries: entries.map((entry, offset) => ({
      ...entry,
      createdAt: base + offset,
    })),
    patch: advanceRoundForWinners(
      session,
      ordered.map(seat => seatItem(seat).player.id),
    ),
  };
}

export function clearStashedRons(sessionId: string): void {
  setStash(stash().filter(item => item.sessionId !== sessionId));
}

/**
 * Problem recording the whole batch, or `undefined` when every hand fits the
 * session and the winners share one discarder. Each hand faces the per-hand
 * checks; the pot is judged once for the nearest winner, who takes all sticks
 * on the table.
 */
export function multiRonBlockReason(
  candidates: readonly StashedRon[],
  session: Session,
  locale: Locale,
  declarerPicks: readonly StickDeclarer[],
): string | undefined {
  const t = messagesFor(locale);
  for (const candidate of candidates) {
    if (candidate.hand.winMethod !== 'ron') {
      return t.applyBlockRonOnly;
    }
    if (candidate.sessionId !== session.id) {
      return t.applyBlockStashSession;
    }
    const reason = applyHandBlockReason(
      candidate.hand,
      session,
      candidate.winnerSeat,
      locale,
    );
    if (reason !== undefined) {
      return reason;
    }
  }
  const [first, ...rest] = candidates;
  if (first === undefined) {
    return undefined;
  }
  const discarderSeat = first.hand.from;
  if (discarderSeat === undefined) {
    return undefined;
  }
  for (const candidate of rest) {
    if (candidate.hand.from !== discarderSeat) {
      return t.applyBlockDiscarderMismatch(
        seatLabel(discarderSeat, locale),
        seatLabel(candidate.hand.from ?? discarderSeat, locale),
      );
    }
  }
  const seen = new Set<string>();
  for (const candidate of candidates) {
    if (seen.has(candidate.winnerSeat)) {
      return t.applyBlockWinnerDuplicate(
        seatLabel(candidate.winnerSeat, locale),
      );
    }
    seen.add(candidate.winnerSeat);
  }
  const nearest = nearestCandidate(candidates, session);
  if (nearest === undefined) {
    return undefined;
  }
  return potBlockReason(nearest.hand, session, locale, declarerPicks);
}

/** Per-player change of the whole batch, matching the written entries. */
export function multiRonPreview(
  candidates: readonly StashedRon[],
  session: Session,
  declarerPicks: readonly StickDeclarer[],
): Record<string, number> {
  const { entries } = buildMultiRonWrite(candidates, session, declarerPicks);
  const preview: Record<string, number> = {};
  for (const entry of entries) {
    for (const [playerId, delta] of Object.entries(entry.deltas)) {
      preview[playerId] = (preview[playerId] ?? 0) + delta;
    }
  }
  return preview;
}

/**
 * Input of the winner nearest the discarder: it claims the stick pot, so the
 * pot arithmetic and the missing-stick declarers are judged against it.
 */
export function nearestStashedHand(
  candidates: readonly StashedRon[],
  session: Session,
): HandInput | undefined {
  return nearestCandidate(candidates, session)?.hand;
}

export function stashedRons(): readonly StashedRon[] {
  return stash();
}

/** Stashed hands recorded into one session, in stash order. */
export function stashedRonsFor(sessionId: string): readonly StashedRon[] {
  return stash().filter(item => item.sessionId === sessionId);
}

export function stashRon(ron: StashedRon): void {
  setStash([...stash(), ron]);
}

export function unstashRon(ron: StashedRon): void {
  setStash(stash().filter(item => item !== ron));
}

/**
 * Batch winners, nearest to the discarder first. Turn order is the seat cycle
 * of the rule, so the closest winner collects the pot and the honba.
 */
export function winnersNearestFirst(
  rule: RuleKind,
  discarderSeat: Direction,
  winnerSeats: readonly Direction[],
): Direction[] {
  const cycle: readonly Direction[] =
    rule === 'sanma'
      ? ['east', 'south', 'west']
      : ['east', 'south', 'west', 'north'];
  const turnDistance = (seat: Direction): number => {
    const offset =
      (cycle.indexOf(seat) - cycle.indexOf(discarderSeat) + cycle.length) %
      cycle.length;
    // The discarder is not a winner; treat it as the farthest seat.
    return offset === 0 ? cycle.length : offset;
  };
  return [...winnerSeats].toSorted((a, b) => turnDistance(a) - turnDistance(b));
}

/** One hand entry; only the nearest winner claims pot and honba. */
function handEntry(
  candidate: StashedRon,
  session: Session,
  winnerSeat: Direction,
  claimsPot: boolean,
): SessionEntry {
  const seats = sessionSeats(session);
  const seatItem = (seat: Direction): SessionSeat => {
    const item = seats.find(entry => entry.seat === seat);
    if (item === undefined) {
      throw new RangeError(`seat ${seat} is not in the session`);
    }
    return item;
  };
  const winner = seatItem(winnerSeat);
  const discarderSeat = candidate.hand.from;
  const detail = handRecordDetail(
    candidate.hand,
    candidate.interpretation,
    {
      dealerPlayerId: session.dealerPlayerId,
      ...(candidate.hand.winMethod === 'ron' && discarderSeat !== undefined
        ? { discarderPlayerId: seatItem(discarderSeat).player.id }
        : {}),
      winnerPlayerId: winner.player.id,
    },
    session.roundNumber,
  );
  if (claimsPot) {
    return {
      createdAt: 0,
      deltas: playerDeltas(
        session,
        seatDeltasForHand(candidate.interpretation, winnerSeat, session.rule),
      ),
      detail,
      id: newId(),
      kind: 'hand',
      // The stored label is the zh rendering of the same detail.
      label: handDetailLabel(detail, 'zh', session.players),
      potDelta: 0 - candidate.hand.riichiSticks * RIICHI_STICK_VALUE,
    };
  }
  // Winners behind the nearest collect the plain ron amount: no honba and no
  // stick pot, so their record shows the hand at honba zero.
  const payment = candidate.interpretation.payment;
  if (payment.ron === undefined) {
    throw new RangeError('a multi-ron side hand must be a ron win');
  }
  const amount =
    payment.ron.amount - honbaBonus(session.rule, 'ron', candidate.hand.honba);
  const sideDeltas: SeatDeltas = { east: 0, north: 0, south: 0, west: 0 };
  sideDeltas[winnerSeat] = amount;
  if (discarderSeat !== undefined) {
    sideDeltas[discarderSeat] = -amount;
  }
  const sideDetail = {
    ...detail,
    honba: 0,
    points: amount,
    riichiSticks: 0,
  };
  return {
    createdAt: 0,
    deltas: playerDeltas(session, sideDeltas),
    detail: sideDetail,
    id: newId(),
    kind: 'hand',
    label: handDetailLabel(sideDetail, 'zh', session.players),
    potDelta: 0,
  };
}

/** The candidate whose hand the nearest winner scored. */
function nearestCandidate(
  candidates: readonly StashedRon[],
  session: Session,
): StashedRon | undefined {
  const [first] = candidates;
  if (first === undefined) {
    return undefined;
  }
  const discarderSeat = first.hand.from;
  if (discarderSeat === undefined) {
    return undefined;
  }
  const [nearestSeat] = winnersNearestFirst(
    session.rule,
    discarderSeat,
    candidates.map(candidate => candidate.winnerSeat),
  );
  return candidates.find(candidate => candidate.winnerSeat === nearestSeat);
}
