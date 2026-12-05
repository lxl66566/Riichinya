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
  type SessionEntry,
} from '../../store/sessions';
import { hanFuDeltas } from './hand-quick';

const CREATED_AT = 1_700_000_000_000;

/** Three han thirty fu child ron: riichi + pinfu + tanyao. */
function winningHand(): HandInput {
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
    riichiSticks: 0,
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
      label: '東1局 ロン 30符3翻',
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
});
