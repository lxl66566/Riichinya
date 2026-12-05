import { describe, expect, it } from 'vitest';

import { applyPayment } from '../../core/payments';
import { seatsFor, SOUL_RULES } from '../../core/rules';
import { scoreHand } from '../../core/scoring';
import { parseTiles } from '../../core/tiles';
import type { HandInput, Tile } from '../../core/types';
import {
  addEntry,
  createSession,
  playerTotals,
  RIICHI_STICK_VALUE,
  type SessionEntry,
  sessionPot,
} from '../../store/sessions';
import { hanFuDeltas } from './hand-quick';

const CREATED_AT = 1_700_000_000_000;

/** Three han thirty fu child ron: riichi + pinfu + tanyao. */
function winningHand(riichiSticks = 0): HandInput {
  const winningTile: Tile = '5s';
  const closedTiles = parseTiles('234m456m678p34s55p5s');
  const index = closedTiles.indexOf(winningTile);
  if (index === -1) throw new Error(`${winningTile} is missing from the hand`);
  closedTiles.splice(index, 1);
  return {
    chankan: false,
    chiihou: false,
    closedTiles,
    doraIndicators: [],
    doubleRiichi: false,
    from: 'west',
    haitei: false,
    honba: 0,
    houtei: false,
    ippatsu: false,
    kita: 0,
    melds: [],
    riichi: true,
    riichiSticks,
    rinshan: false,
    roundWind: 'east',
    rule: 'yonma',
    rules: SOUL_RULES,
    seatWind: 'south',
    tenhou: false,
    uraIndicators: [],
    winMethod: 'ron',
    winningTile,
  };
}

describe('scored hand to session entry', () => {
  it('applies the engine payment to player totals', () => {
    const result = scoreHand(winningHand());
    const interpretation = result.best;
    expect(interpretation).toBeDefined();
    if (!interpretation) {
      throw new Error('expected a winning hand');
    }
    expect([interpretation.han, interpretation.fu]).toEqual([3, 30]);

    const engineDeltas = applyPayment(interpretation, 'south', 'yonma');
    const session = createSession({
      createdAt: CREATED_AT,
      name: '集成测试',
      playerNames: ['东风', '南风', '西风', '北风'],
      rule: 'yonma',
    });
    const deltas: Record<string, number> = {};
    seatsFor('yonma').forEach((direction, seat) => {
      const player = session.players[seat];
      if (!player) throw new Error(`missing player at seat ${String(seat)}`);
      deltas[player.id] = engineDeltas[direction];
    });
    const entry: SessionEntry = {
      createdAt: CREATED_AT + 1,
      deltas,
      id: 'integration-entry',
      kind: 'hand',
      label: '東1局 荣和 30符3翻',
      potDelta: 0,
    };

    const withEntry = addEntry(session, entry);
    const totals = playerTotals(withEntry);
    expect(session.players.map(player => totals[player.id])).toEqual([
      25000, 28900, 21100, 25000,
    ]);

    // The quick-hand helper must produce the same deltas as the engine for the
    // same hand, so a future re-implementation cannot drift unnoticed.
    const quickDeltas = hanFuDeltas({
      dealerSeat: 0,
      discarderSeat: 2,
      fu: interpretation.fu,
      han: interpretation.han,
      honba: 0,
      riichiSticks: 0,
      rule: 'yonma',
      winMethod: 'ron',
      winnerSeat: 1,
    });
    expect(quickDeltas).toEqual(
      seatsFor('yonma').map(direction => engineDeltas[direction]),
    );
  });

  it('settles two declared sticks through a scored hand', () => {
    const result = scoreHand(winningHand(2));
    const interpretation = result.best;
    if (!interpretation) {
      throw new Error('expected a winning hand');
    }
    expect(interpretation.payment.riichiStickBonus).toBe(
      2 * RIICHI_STICK_VALUE,
    );

    const session = createSession({
      createdAt: CREATED_AT,
      name: '供托集成',
      playerNames: ['东风', '南风', '西风', '北风'],
      rule: 'yonma',
    });
    const engineDeltas = applyPayment(interpretation, 'south', 'yonma');
    const deltas: Record<string, number> = {};
    seatsFor('yonma').forEach((direction, seat) => {
      const player = session.players[seat];
      if (!player) throw new Error(`missing player at seat ${String(seat)}`);
      deltas[player.id] = engineDeltas[direction];
    });

    // Two players declared before the hand took both sticks out of the pot.
    let potted = session;
    for (const seat of [0, 3]) {
      const player = session.players[seat];
      if (!player) throw new Error(`missing player at seat ${String(seat)}`);
      potted = addEntry(potted, {
        createdAt: CREATED_AT + seat,
        deltas: { [player.id]: -RIICHI_STICK_VALUE },
        id: `riichi-${String(seat)}`,
        kind: 'riichi',
        label: `立直 · ${player.name}`,
        potDelta: RIICHI_STICK_VALUE,
      });
    }
    expect(sessionPot(potted)).toBe(2 * RIICHI_STICK_VALUE);

    const potDelta = 0 - interpretation.payment.riichiStickBonus;
    expect(Object.values(deltas).reduce((sum, delta) => sum + delta, 0)).toBe(
      -potDelta,
    );

    const settled = addEntry(potted, {
      createdAt: CREATED_AT + 10,
      deltas,
      id: 'pot-entry',
      kind: 'hand',
      label: '東1局 荣和 30符3翻 供托2',
      potDelta,
    });

    expect(sessionPot(settled)).toBe(0);
    const totals = playerTotals(settled);
    expect(session.players.map(player => totals[player.id])).toEqual([
      24000, 30900, 21100, 24000,
    ]);
  });
});
