import { describe, expect, it } from 'vitest';

import { computeRonPayment, computeTsumoPayment } from '../../../core/payments';
import { SOUL_RULES } from '../../../core/rules';
import type {
  HandInput,
  RuleKind,
  ScoreInterpretation,
} from '../../../core/types';
import {
  addEntries,
  addEntry,
  createSession,
  type Session,
} from '../../../store/sessions';
import { handDetailLabel } from '../../game/entry-detail';
import {
  applyBlockReason,
  handRecordDetail,
  planPotSettlement,
  playerDeltas,
  potDeclarerIds,
  seatDeltasForHand,
  sessionBlockReason,
  sessionSeats,
} from './apply-hand';

function handOf(overrides: Partial<HandInput> = {}): HandInput {
  return {
    chankan: false,
    chiihou: false,
    closedTiles: [],
    doraIndicators: [],
    doubleRiichi: false,
    from: 'west',
    haitei: false,
    honba: 0,
    houtei: false,
    ippatsu: false,
    kita: 0,
    melds: [],
    riichi: false,
    riichiSticks: 0,
    rinshan: false,
    roundWind: 'east',
    rule: 'yonma',
    rules: SOUL_RULES,
    seatWind: 'south',
    tenhou: false,
    uraIndicators: [],
    winMethod: 'ron',
    winningTile: '4m',
    ...overrides,
  };
}

function interpretationOf(
  rule: RuleKind,
  winMethod: 'ron' | 'tsumo',
  overrides: Partial<ScoreInterpretation> = {},
): ScoreInterpretation {
  const shared = {
    basicPoints: 2000,
    honba: 0,
    riichiSticks: 0,
    rule,
    winnerSeat: 'south' as const,
  };
  return {
    basicPoints: 2000,
    dora: { aka: 0, dora: 0, kita: 0, total: 0, ura: 0 },
    fu: 30,
    fuEntries: [],
    han: 5,
    isStandardHand: true,
    limit: 'mangan',
    payment:
      winMethod === 'ron'
        ? computeRonPayment({ ...shared, from: 'west' })
        : computeTsumoPayment(shared),
    rawFu: 30,
    waitType: 'ryanmen',
    yaku: [{ han: 1, name: 'tanyao' }],
    yakuHan: 1,
    ...overrides,
  };
}

/** Deltas in session seat order, so random player ids do not matter. */
function seatDeltas(
  session: Session,
  interpretation: ScoreInterpretation,
): number[] {
  const deltas = playerDeltas(
    session,
    seatDeltasForHand(interpretation, 'south', session.rule),
  );
  return sessionSeats(session).map(item => deltas[item.player.id] ?? 0);
}

function sessionOf(rule: RuleKind): Session {
  return createSession({
    createdAt: 0,
    name: '测试',
    playerNames: ['东', '南', '西', '北'].slice(0, rule === 'sanma' ? 3 : 4),
    rule,
  });
}

describe('session seats', () => {
  it('maps seats to players in turn order', () => {
    const session = sessionOf('sanma');

    expect(
      sessionSeats(session).map(item => [item.seat, item.player.name]),
    ).toEqual([
      ['east', '东'],
      ['south', '南'],
      ['west', '西'],
    ]);
  });
});

describe('session compatibility', () => {
  it('rejects a different rule kind', () => {
    expect(sessionBlockReason(sessionOf('sanma'), 'yonma', 'zh')).toContain(
      '三麻',
    );
  });

  it('rejects a player count that does not match the rule', () => {
    const session = sessionOf('yonma');
    const short = { ...session, players: session.players.slice(0, 3) };

    expect(sessionBlockReason(short, 'yonma', 'zh')).toContain('3 名玩家');
  });

  it('does not let the winner discard the winning tile', () => {
    const session = sessionOf('yonma');

    expect(
      applyBlockReason(handOf({ from: 'south' }), session, 'south', 'zh'),
    ).toBe('和了者不能是放铳者。');
  });

  it('rejects a winner seat the session does not have', () => {
    const session = sessionOf('sanma');

    expect(
      applyBlockReason(handOf({ rule: 'sanma' }), session, 'north', 'zh'),
    ).toContain('不在该对局中');
  });

  it('blocks a hand that takes more sticks than the pot holds', () => {
    const session = sessionOf('yonma');
    const first = session.players[0];
    if (!first) throw new Error('missing player');
    const declared = addEntry(session, {
      createdAt: 0,
      deltas: { [first.id]: -1000 },
      id: 'riichi-1',
      kind: 'riichi',
      label: '立直 · 东',
      potDelta: 1000,
    });

    expect(
      applyBlockReason(handOf({ riichiSticks: 2 }), declared, 'south', 'zh'),
    ).toContain('立直者');
    expect(
      applyBlockReason(handOf({ riichiSticks: 1 }), declared, 'south', 'zh'),
    ).toBeUndefined();
  });
});

describe('pot settlement', () => {
  it('adds the missing sticks for their trailing declarers', () => {
    const session = sessionOf('yonma');
    const declared = addEntry(session, {
      createdAt: 0,
      deltas: { [session.players[0]?.id ?? '']: -1000 },
      id: 'riichi-1',
      kind: 'riichi',
      label: '立直 · 东',
      potDelta: 1000,
    });

    expect(
      planPotSettlement(handOf({ riichiSticks: 1 }), session, ['south']),
    ).toEqual({
      ok: true,
      settlement: { added: ['south'], after: 0, before: 0 },
    });
    // The recorded east stick covers one stick; only 西 is missing.
    expect(
      planPotSettlement(handOf({ riichiSticks: 2 }), declared, ['west']),
    ).toEqual({
      ok: true,
      settlement: { added: ['west'], after: 0, before: 1000 },
    });
  });

  it('lists the declarers of sticks already in the pot oldest first', () => {
    const session = sessionOf('yonma');
    const [first, second] = session.players;
    if (!first || !second) throw new Error('missing players');
    const declared = addEntries(session, [
      {
        createdAt: 0,
        deltas: { [first.id]: -1000 },
        id: 'riichi-east',
        kind: 'riichi',
        label: '立直 · 东',
        potDelta: 1000,
      },
      {
        createdAt: 1,
        deltas: { [second.id]: -1000 },
        id: 'riichi-south',
        kind: 'riichi',
        label: '立直 · 南',
        potDelta: 1000,
      },
    ]);
    expect(potDeclarerIds(declared)).toEqual([first.id, second.id]);

    const collected = addEntry(declared, {
      createdAt: 2,
      deltas: Object.fromEntries(
        session.players.map(player => [
          player.id,
          player.id === first.id ? 2000 : 0,
        ]),
      ),
      id: 'hand',
      kind: 'hand',
      label: '和了',
      potDelta: -2000,
    });
    expect(potDeclarerIds(collected)).toEqual([]);
  });

  it('attributes every stick of a multi-stick declarer to that player', () => {
    const session = sessionOf('yonma');
    const [first, second] = session.players;
    if (!first || !second) throw new Error('missing players');
    const declared = addEntries(session, [
      {
        createdAt: 0,
        deltas: { [first.id]: -2000 },
        id: 'riichi-east',
        kind: 'riichi',
        label: '立直 · 东',
        potDelta: 2000,
      },
      {
        createdAt: 1,
        deltas: { [second.id]: -1000 },
        id: 'riichi-south',
        kind: 'riichi',
        label: '立直 · 南',
        potDelta: 1000,
      },
    ]);

    expect(potDeclarerIds(declared)).toEqual([first.id, first.id, second.id]);
    expect(
      applyBlockReason(handOf({ riichiSticks: 3 }), declared, 'south', 'zh'),
    ).toBeUndefined();
  });

  it('blocks a hand that would leave part of the pot behind', () => {
    const session = sessionOf('yonma');
    const declared = addEntry(session, {
      createdAt: 0,
      deltas: { [session.players[0]?.id ?? '']: -1000 },
      id: 'riichi-1',
      kind: 'riichi',
      label: '立直 · 东',
      potDelta: 1000,
    });

    expect(
      planPotSettlement(handOf({ riichiSticks: 0 }), declared, []),
    ).toEqual({ kind: 'leftover', need: 0, ok: false, pot: 1000 });
    expect(
      applyBlockReason(handOf({ riichiSticks: 0 }), declared, 'south', 'zh'),
    ).toBe(
      '牌局还有 1000 点供托未取走，但计算器供托为 0。和了必须取走全部供托，请先修改计算器的供托。',
    );
  });

  it('blocks a missing declarer or a pot that is not whole sticks', () => {
    const session = sessionOf('yonma');
    expect(
      applyBlockReason(handOf({ riichiSticks: 1 }), session, 'south', 'zh', [
        null,
      ]),
    ).toBe('供托不足：需要取走 1000 点，当前供托 0 点。请为立直棒选择立直者。');
    expect(
      applyBlockReason(handOf({ riichiSticks: 1 }), session, 'south', 'zh', [
        'south',
      ]),
    ).toBeUndefined();

    const odd = addEntry(session, {
      createdAt: 0,
      deltas: {},
      id: 'odd-pot',
      kind: 'adjust',
      label: '补供托',
      potDelta: 500,
    });
    expect(
      applyBlockReason(handOf({ riichiSticks: 1 }), odd, 'south', 'zh', [
        'south',
      ]),
    ).toContain('无法自动补记立直');
  });
});

describe('seat deltas', () => {
  it('debits only the discarder on a ron', () => {
    const session = sessionOf('yonma');

    expect(seatDeltas(session, interpretationOf('yonma', 'ron'))).toEqual([
      0, 8000, -8000, 0,
    ]);
  });

  it('splits a yonma tsumo between dealer and children', () => {
    const session = sessionOf('yonma');

    expect(seatDeltas(session, interpretationOf('yonma', 'tsumo'))).toEqual([
      -4000, 8000, -2000, -2000,
    ]);
  });

  it('uses the two sanma payers instead of a fourth seat', () => {
    const session = sessionOf('sanma');

    expect(seatDeltas(session, interpretationOf('sanma', 'tsumo'))).toEqual([
      -4000, 6000, -2000,
    ]);
  });
});

describe('handRecordDetail', () => {
  it('rebuilds the zh record label byte-for-byte', () => {
    const interpretation = interpretationOf('yonma', 'ron', {
      fu: 30,
      han: 2,
      limit: undefined,
      payment: computeRonPayment({
        basicPoints: 500,
        from: 'west',
        honba: 0,
        riichiSticks: 0,
        rule: 'yonma',
        winnerSeat: 'south',
      }),
      yaku: [
        { han: 1, name: 'tanyao' },
        { han: 1, name: 'pinfu' },
      ],
    });

    expect(
      handDetailLabel(handRecordDetail(handOf(), interpretation), 'zh'),
    ).toBe('东场 荣和 断幺九、平和 30符 2翻 2,000点');
  });

  it('renders the same hand fully in Japanese', () => {
    const interpretation = interpretationOf('yonma', 'ron', {
      fu: 30,
      han: 2,
      limit: undefined,
      payment: computeRonPayment({
        basicPoints: 500,
        from: 'west',
        honba: 0,
        riichiSticks: 0,
        rule: 'yonma',
        winnerSeat: 'south',
      }),
      yaku: [
        { han: 1, name: 'tanyao' },
        { han: 1, name: 'pinfu' },
      ],
    });

    expect(
      handDetailLabel(handRecordDetail(handOf(), interpretation), 'ja'),
    ).toBe('東場 ロン 断幺九、平和 30符 2飜 2,000点');
  });

  it('shows the limit tier instead of the han count and keeps honba', () => {
    const detail = handRecordDetail(
      handOf({ honba: 2 }),
      interpretationOf('yonma', 'ron'),
    );

    expect(handDetailLabel(detail, 'zh')).toBe(
      '东场 荣和 断幺九 满贯 2本场 8,000点',
    );
    expect(handDetailLabel(detail, 'ja')).toBe(
      '東場 ロン 断幺九 満貫 2本場 8,000点',
    );
  });

  it('records the session round number and renders the winner name', () => {
    const detail = handRecordDetail(
      handOf(),
      interpretationOf('yonma', 'ron'),
      { winnerPlayerId: 'winner' },
      2,
    );
    const players = [{ id: 'winner', name: '乙' }];

    expect(detail.roundNumber).toBe(2);
    expect(handDetailLabel(detail, 'zh', players)).toBe(
      '东2局 乙 荣和 断幺九 满贯 8,000点',
    );
    expect(handDetailLabel(detail, 'ja', players)).toBe(
      '東2局 乙 ロン 断幺九 満貫 8,000点',
    );
  });
});
