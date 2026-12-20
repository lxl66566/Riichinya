import { describe, expect, it } from 'vitest';

import {
  addEntry,
  createSession,
  type Session,
  type SessionEntry,
} from '../../store/sessions';
import { boardRows } from './board';

const CREATED_AT = 1_700_000_000_000;

/** Entry whose deltas follow seat order. */
function seatEntry(session: Session, deltas: readonly number[]): SessionEntry {
  const byPlayer: Record<string, number> = {};
  session.players.forEach((player, seat) => {
    byPlayer[player.id] = deltas[seat] ?? 0;
  });
  return {
    createdAt: CREATED_AT + 1,
    deltas: byPlayer,
    id: 'entry-hand',
    kind: 'hand',
    label: '東1局 荣和',
    potDelta: 0,
  };
}

function sessionOf(rule: 'sanma' | 'yonma', names: readonly string[]): Session {
  return createSession({
    createdAt: CREATED_AT,
    name: '测试对局',
    playerNames: names,
    rule,
  });
}

describe('standings board rows', () => {
  it('applies uma and the projection for a full 四麻 table', () => {
    const session = sessionOf('yonma', ['甲', '乙', '丙', '丁']);
    const played = addEntry(
      session,
      seatEntry(session, [12000, 12000, -24000, 0]),
    );
    const board = boardRows(played);

    expect(board.full).toBe(true);
    expect(
      board.rows.map(row => [
        row.playerName,
        row.relative,
        row.uma,
        row.projected,
      ]),
    ).toEqual([
      ['甲', 12000, 15000, 27000],
      ['乙', 12000, 5000, 17000],
      ['丁', 0, -5000, -5000],
      ['丙', -24000, -15000, -39000],
    ]);
    expect(
      board.rows.filter(row => row.last).map(row => row.playerName),
    ).toEqual(['丙']);
  });

  it('leaves uma and the projection unset for an incomplete 四麻 table', () => {
    const full = sessionOf('yonma', ['甲', '乙', '丙', '丁']);
    const board = boardRows({ ...full, players: full.players.slice(0, 3) });

    expect(board.full).toBe(false);
    expect(board.rows).toHaveLength(3);
    for (const row of board.rows) {
      expect(row.uma).toBeUndefined();
      expect(row.projected).toBeUndefined();
      expect(row.relative).toBe(0);
    }
    expect(board.rows.at(-1)?.last).toBe(true);
  });

  it('keeps 三麻 projections with three players', () => {
    const board = boardRows(sessionOf('sanma', ['甲', '乙', '丙']));

    expect(board.full).toBe(true);
    expect(board.rows.map(row => row.uma)).toEqual([15000, 0, -15000]);
  });
});
