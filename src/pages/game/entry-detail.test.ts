import { describe, expect, it } from 'vitest';

import {
  type CalculatorHandDetail,
  createSession,
  type SessionEntry,
} from '../../store/sessions';
import { entryLogLabel, handDetailLabel, hasHandRoles } from './entry-detail';
import { handDetail } from './hand-quick';

const QUICK_RON = {
  dealerSeat: 0,
  fu: 30,
  han: 3,
  honba: 0,
  round: '東1局',
  winMethod: 'ron',
  winnerSeat: 1,
} as const;

const CALCULATOR_DETAIL: CalculatorHandDetail = {
  fu: 40,
  han: 1,
  honba: 0,
  points: 1300,
  roundWind: 'east',
  source: 'calculator',
  winMethod: 'ron',
  yaku: ['riichi'],
};

describe('hand detail labels', () => {
  it('rebuilds the zh quick-hand label byte-for-byte', () => {
    expect(handDetailLabel(handDetail(QUICK_RON), 'zh')).toBe(
      '東1局 荣和 30符 3翻',
    );
  });

  it('renders the same quick hand fully in Japanese', () => {
    expect(handDetailLabel(handDetail(QUICK_RON), 'ja')).toBe(
      '東1局 ロン 30符 3飜',
    );
  });

  it('splits the tsumo label by winner seat', () => {
    const tsumoInput = {
      ...QUICK_RON,
      fu: 40,
      han: 4,
      honba: 2,
      round: undefined,
      winMethod: 'tsumo',
      winnerSeat: 0,
    } as const;
    const dealer = handDetail(tsumoInput);
    const child = handDetail({ ...tsumoInput, winnerSeat: 2 });

    expect(handDetailLabel(dealer, 'zh')).toBe('亲家自摸 40符 4翻 2本场');
    expect(handDetailLabel(dealer, 'ja')).toBe('親ツモ 40符 4飜 2本場');
    expect(handDetailLabel(child, 'zh')).toBe('闲家自摸 40符 4翻 2本场');
    expect(handDetailLabel(child, 'ja')).toBe('子ツモ 40符 4飜 2本場');
  });

  it('omits fu/han of a direct-payment quick hand', () => {
    const detail = handDetail({
      dealerSeat: 0,
      honba: 0,
      round: '南2局',
      winMethod: 'ron',
      winnerSeat: 1,
    });

    expect(handDetailLabel(detail, 'zh')).toBe('南2局 荣和');
  });

  it('rebuilds the zh calculator label byte-for-byte', () => {
    expect(handDetailLabel(CALCULATOR_DETAIL, 'zh')).toBe(
      '东场 荣和 立直 40符 1翻 1,300点',
    );
  });

  it('renders the same calculator hand fully in Japanese', () => {
    expect(handDetailLabel(CALCULATOR_DETAIL, 'ja')).toBe(
      '東場 ロン 立直 40符 1飜 1,300点',
    );
  });

  it('renders calculator yaku names in the UI locale', () => {
    const detail: CalculatorHandDetail = {
      ...CALCULATOR_DETAIL,
      han: 2,
      yaku: ['iipeiko', 'chanta'],
    };

    expect(handDetailLabel(detail, 'zh')).toBe(
      '东场 荣和 一杯口、混全带幺九 40符 2翻 1,300点',
    );
    expect(handDetailLabel(detail, 'ja')).toBe(
      '東場 ロン 一盃口、混全帯幺九 40符 2飜 1,300点',
    );
  });

  it('replaces fu/han with the limit tier and keeps honba', () => {
    const detail: CalculatorHandDetail = {
      ...CALCULATOR_DETAIL,
      fu: 30,
      han: 5,
      honba: 2,
      limit: 'mangan',
      points: 8000,
      yaku: ['tanyao'],
    };

    expect(handDetailLabel(detail, 'zh')).toBe(
      '东场 荣和 断幺九 满贯 2本场 8,000点',
    );
    expect(handDetailLabel(detail, 'ja')).toBe(
      '東場 ロン 断幺九 満貫 2本場 8,000点',
    );
  });

  it('renders the recorded round number and a resolvable winner name', () => {
    const detail: CalculatorHandDetail = {
      ...CALCULATOR_DETAIL,
      roundNumber: 2,
      winnerPlayerId: 'winner',
    };
    const players = [{ id: 'winner', name: '乙' }];

    expect(handDetailLabel(detail, 'zh', players)).toBe(
      '东2局 乙 荣和 立直 40符 1翻 1,300点',
    );
    expect(handDetailLabel(detail, 'ja', players)).toBe(
      '東2局 乙 ロン 立直 40符 1飜 1,300点',
    );
  });

  it('adds the winner name to a quick hand when its player resolves', () => {
    const detail = handDetail({ ...QUICK_RON, winnerPlayerId: 'winner' });
    const players = [{ id: 'winner', name: '乙' }];

    expect(handDetailLabel(detail, 'zh', players)).toBe(
      '東1局 乙 荣和 30符 3翻',
    );
    expect(handDetailLabel(detail, 'ja', players)).toBe(
      '東1局 乙 ロン 30符 3飜',
    );
    expect(handDetailLabel(detail, 'zh', [])).toBe('東1局 荣和 30符 3翻');
  });
});

describe('entry log label', () => {
  it('renders a detail entry in the UI locale', () => {
    const entry: SessionEntry = {
      createdAt: 1,
      deltas: {},
      detail: handDetail(QUICK_RON),
      id: 'entry-hand',
      kind: 'hand',
      label: '東1局 荣和 30符3翻',
      potDelta: 0,
    };

    expect(entryLogLabel(entry, 'zh')).toBe('東1局 荣和 30符 3翻');
    expect(entryLogLabel(entry, 'ja')).toBe('東1局 ロン 30符 3飜');
  });

  it('falls back to the stored label of a legacy entry', () => {
    const entry: SessionEntry = {
      createdAt: 1,
      deltas: {},
      id: 'entry-legacy',
      kind: 'hand',
      label: '東1局 荣和 30符3翻',
      potDelta: 0,
    };

    expect(entryLogLabel(entry, 'ja')).toBe('東1局 荣和 30符3翻');
  });

  it('keeps the stored label of a calculator detail without a round number', () => {
    const session = createSession({
      createdAt: 1,
      name: '测试',
      playerNames: ['甲', '乙', '丙', '丁'],
      rule: 'yonma',
    });
    const entry: SessionEntry = {
      createdAt: 2,
      deltas: {},
      detail: {
        ...CALCULATOR_DETAIL,
        winnerPlayerId: session.players[1]?.id,
      },
      id: 'entry-legacy-calculator',
      kind: 'hand',
      label: '东场 荣和 立直 40符 1翻 1,300点',
      potDelta: 0,
    };

    expect(entryLogLabel(entry, 'ja', session.players)).toBe(entry.label);
  });

  it('renders a quick hand with its recorded round and winner name', () => {
    const session = createSession({
      createdAt: 1,
      name: '测试',
      playerNames: ['甲', '乙', '丙', '丁'],
      rule: 'yonma',
    });
    const winner = session.players[1];
    if (!winner) throw new Error('missing player');
    const entry: SessionEntry = {
      createdAt: 2,
      deltas: {},
      detail: handDetail({
        dealerSeat: 0,
        honba: 0,
        round: '南3局',
        winMethod: 'tsumo',
        winnerPlayerId: winner.id,
        winnerSeat: 1,
      }),
      id: 'entry-quick-winner',
      kind: 'hand',
      label: '南3局 乙 闲家自摸',
      potDelta: 0,
    };

    expect(entryLogLabel(entry, 'zh', session.players)).toBe(
      '南3局 乙 闲家自摸',
    );
    expect(entryLogLabel(entry, 'ja', session.players)).toBe('南3局 乙 子ツモ');
  });

  it('renders a stored riichi label unchanged', () => {
    const session = createSession({
      createdAt: 1,
      name: '测试',
      playerNames: ['甲', '乙', '丙', '丁'],
      rule: 'yonma',
    });
    const entry: SessionEntry = {
      createdAt: 2,
      deltas: { [session.players[0]?.id ?? '']: -1000 },
      id: 'entry-riichi',
      kind: 'riichi',
      label: '立直 · 甲',
      potDelta: 1000,
    };

    expect(entryLogLabel(entry, 'ja')).toBe('立直 · 甲');
  });

  it('rebuilds riichi and adjust labels from details and current names', () => {
    const session = createSession({
      createdAt: 1,
      name: '测试',
      playerNames: ['甲', '乙', '丙', '丁'],
      rule: 'yonma',
    });
    const first = session.players[0];
    const second = session.players[1];
    if (!first || !second) throw new Error('missing players');
    const riichi: SessionEntry = {
      createdAt: 2,
      deltas: { [first.id]: -1000 },
      detail: { declarerPlayerId: first.id, source: 'riichi' },
      id: 'entry-riichi',
      kind: 'riichi',
      label: '立直 · 旧名',
      potDelta: 1000,
    };
    const adjust: SessionEntry = {
      createdAt: 3,
      deltas: { [second.id]: 500 },
      detail: { playerId: second.id, source: 'adjust' },
      id: 'entry-adjust',
      kind: 'adjust',
      label: '修正 · 旧名',
      potDelta: 0,
    };
    const renamed = session.players.map(player =>
      player.id === first.id ? { ...player, name: '梅' } : player,
    );

    expect(entryLogLabel(riichi, 'ja', session.players)).toBe('立直 · 甲');
    expect(entryLogLabel(riichi, 'zh', renamed)).toBe('立直 · 梅');
    expect(entryLogLabel(adjust, 'ja', session.players)).toBe('修正 · 乙');
    // A detail whose player is gone falls back to the stored label.
    expect(entryLogLabel(riichi, 'ja', [])).toBe('立直 · 旧名');
    expect(hasHandRoles(riichi)).toBe(false);
  });
});
