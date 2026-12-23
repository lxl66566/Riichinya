import { describe, expect, it } from 'vitest';

import { SOUL_RULES } from './rules';
import { scoreHand, validateHandInput } from './scoring';
import { parseTiles } from './tiles';
import type {
  HandInput,
  MeldInput,
  RuleOptions,
  ScoreInterpretation,
  ScoreResult,
  Tile,
} from './types';
import type { ValidationCode } from './validation-messages';

function bestOf(input: HandInput): ScoreInterpretation {
  const { best } = score(input);
  if (!best) throw new Error('expected a winning hand');
  return best;
}

/** Codes of the problems `validateHandInput` reports for a hand input. */
function codesOf(input: HandInput): ValidationCode[] {
  return validateHandInput(input).errors.map(issue => issue.code);
}

function engineErrorsOf(input: HandInput): string[] {
  const { errors, valid } = score(input);
  expect(valid).toBe(false);
  return errors;
}

/** Builds a hand from 14-tile notation, pulling the winning tile back out. */
function handInput(
  notation: string,
  winningTile: Tile,
  overrides: Partial<HandInput> = {},
): HandInput {
  const closedTiles = parseTiles(notation);
  const index = closedTiles.indexOf(winningTile);
  if (index === -1)
    throw new Error(`${winningTile} is not part of ${notation}`);
  closedTiles.splice(index, 1);
  return {
    chankan: false,
    chiihou: false,
    closedTiles,
    doraIndicators: [],
    doubleRiichi: false,
    from: overrides.winMethod === 'tsumo' ? undefined : 'west',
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
    winningTile,
    ...overrides,
  };
}

function score(input: HandInput): ScoreResult {
  return scoreHand(input);
}

function yakuNames(interpretation: ScoreInterpretation): string[] {
  return interpretation.yaku.map(hit => hit.name);
}

describe('rules-spec regression examples', () => {
  it('pays 1000 for 1 han 30 fu on a child ron', () => {
    const interpretation = bestOf(handInput('123m456m789p23s55p4s', '4s'));
    expect(yakuNames(interpretation)).toEqual(['pinfu']);
    expect(interpretation.fu).toBe(30);
    expect(interpretation.han).toBe(1);
    expect(interpretation.payment.ron?.amount).toBe(1000);
  });

  it('pays 2000 for 2 han 30 fu on a child ron', () => {
    const interpretation = bestOf(handInput('234m456m678p34s55p5s', '5s'));
    expect(yakuNames(interpretation)).toEqual(['pinfu', 'tanyao']);
    expect(interpretation.fu).toBe(30);
    expect(interpretation.han).toBe(2);
    expect(interpretation.payment.ron?.amount).toBe(2000);
  });

  it('pays 3900 for 3 han 30 fu on a child ron', () => {
    const interpretation = bestOf(
      handInput('234m456m678p34s55p5s', '5s', { riichi: true }),
    );
    expect(interpretation.han).toBe(3);
    expect(interpretation.basicPoints).toBe(960);
    expect(interpretation.payment.ron?.amount).toBe(3900);
  });

  it('pays 1300/2600 for 4 han 20 fu pinfu tsumo', () => {
    const interpretation = bestOf(
      handInput('234m456m678p34s55p5s', '5s', {
        riichi: true,
        winMethod: 'tsumo',
      }),
    );
    expect(yakuNames(interpretation)).toEqual([
      'riichi',
      'menzen-tsumo',
      'pinfu',
      'tanyao',
    ]);
    expect(interpretation.fu).toBe(20);
    expect(interpretation.payment.tsumo).toEqual({
      fromDealer: 2600,
      fromEachNonDealer: 1300,
    });
    expect(interpretation.payment.fromPlayers).toBe(5200);
  });

  it('pays 3200 for 七対子 + 立直 on a child ron', () => {
    const interpretation = bestOf(
      handInput('11m22p33p44s55s66s77s', '7s', { riichi: true }),
    );
    expect(yakuNames(interpretation)).toEqual(['chiitoitsu', 'riichi']);
    expect(interpretation.isStandardHand).toBe(false);
    expect(interpretation.fu).toBe(25);
    expect(interpretation.rawFu).toBe(25);
    expect(interpretation.fuEntries).toEqual([
      { reason: 'chiitoitsu', value: 25 },
    ]);
    expect(interpretation.waitType).toBe('tanki');
    expect(interpretation.payment.ron?.amount).toBe(3200);
  });

  it('pays 7700 for 4 han 30 fu while kiriage mangan is off', () => {
    const interpretation = bestOf(
      handInput('234m456m678p34s55p5s', '5s', {
        ippatsu: true,
        riichi: true,
      }),
    );
    expect(interpretation.han).toBe(4);
    expect(interpretation.fu).toBe(30);
    expect(interpretation.limit).toBeUndefined();
    expect(interpretation.payment.ron?.amount).toBe(7700);
  });

  it('promotes that hand to mangan when kiriage is enabled', () => {
    const interpretation = bestOf(
      handInput('234m456m678p34s55p5s', '5s', {
        ippatsu: true,
        riichi: true,
        rules: { ...SOUL_RULES, kiriageMangan: true },
      }),
    );
    expect(interpretation.limit).toBe('mangan');
    expect(interpretation.payment.ron?.amount).toBe(8000);
  });

  it('pays 700/1300 for 2 han 40 fu on a child tsumo', () => {
    const interpretation = bestOf(
      handInput('999s555m456p23p77p4p', '4p', {
        riichi: true,
        winMethod: 'tsumo',
      }),
    );
    expect(interpretation.han).toBe(2);
    expect(interpretation.rawFu).toBe(34);
    expect(interpretation.fu).toBe(40);
    expect(interpretation.fuEntries).toEqual(
      expect.arrayContaining([
        { reason: 'closed triplet of terminals/honors', value: 8 },
        { reason: 'closed triplet of simples', value: 4 },
        { reason: 'tsumo', value: 2 },
      ]),
    );
    expect(interpretation.payment.tsumo).toEqual({
      fromDealer: 1300,
      fromEachNonDealer: 700,
    });
  });

  it('pays 30 fu for a 食い平和 shape', () => {
    const chi: MeldInput = {
      calledIndex: 0,
      from: 'east',
      kind: 'chi',
      tiles: ['2s', '3s', '4s'],
    };
    const interpretation = bestOf(
      handInput('234m456m678p55p', '4m', { melds: [chi] }),
    );
    expect(interpretation.rawFu).toBe(20);
    expect(interpretation.fu).toBe(30);
    expect(yakuNames(interpretation)).toEqual(['tanyao']);
    expect(interpretation.payment.ron?.amount).toBe(1000);
  });

  it('counts a 連風牌 pair as 4 fu', () => {
    const interpretation = bestOf(
      handInput('234m456m678p11z345s', '5s', {
        riichi: true,
        seatWind: 'east',
      }),
    );
    expect(interpretation.fuEntries).toEqual(
      expect.arrayContaining([{ reason: 'double wind pair', value: 4 }]),
    );
    expect(interpretation.rawFu).toBe(34);
    expect(interpretation.fu).toBe(40);
    expect(interpretation.payment.ron?.amount).toBe(2000);
  });
});

describe('yakuman', () => {
  it('pays a single yakuman to the child and the dealer', () => {
    const child = bestOf(handInput('234s234s666s888s66z', '4s'));
    expect(yakuNames(child)).toEqual(['ryuuiisou']);
    expect(child.limit).toBe('yakuman');
    expect(child.yaku[0]?.han).toBe(13);
    expect(child.payment.ron?.amount).toBe(32000);

    const dealer = bestOf(
      handInput('234s234s666s888s66z', '4s', { seatWind: 'east' }),
    );
    expect(dealer.payment.ron?.amount).toBe(48000);
  });

  it('pays 四暗刻 tsumo as a single yakuman', () => {
    const interpretation = bestOf(
      handInput('111m333m555p77p999p', '9p', { winMethod: 'tsumo' }),
    );
    expect(yakuNames(interpretation)).toEqual(['suuankou']);
    expect(interpretation.waitType).toBe('shanpon');
    expect(interpretation.limit).toBe('yakuman');
    expect(interpretation.payment.fromPlayers).toBe(32000);
  });

  it('stacks 字一色 with 四暗刻 into a double yakuman', () => {
    const interpretation = bestOf(
      handInput('111z222z333z555z66z', '5z', { winMethod: 'tsumo' }),
    );
    expect(yakuNames(interpretation)).toEqual(['suuankou', 'tsuuiisou']);
    expect(interpretation.yakuHan).toBe(26);
    expect(interpretation.han).toBe(26);
    expect(interpretation.limit).toBe('double-yakuman');
    expect(interpretation.basicPoints).toBe(16000);
    expect(interpretation.payment.fromPlayers).toBe(64000);
  });

  it('pays 国士無双十三面 as a double yakuman', () => {
    const interpretation = bestOf(handInput('19m19p19s1234567z1m', '1m'));
    expect(yakuNames(interpretation)).toEqual(['kokushi-musou']);
    expect(interpretation.waitType).toBe('kokushi-wide');
    expect(interpretation.limit).toBe('double-yakuman');
    expect(interpretation.payment.ron?.amount).toBe(64000);
  });

  it('pays 四暗刻単騎 as a double yakuman', () => {
    const interpretation = bestOf(handInput('111m222m333m444m55p', '5p'));
    expect(interpretation.waitType).toBe('tanki');
    expect(interpretation.limit).toBe('double-yakuman');
    expect(interpretation.payment.ron?.amount).toBe(64000);
  });

  it('ignores dora on a yakuman hand but still shows them', () => {
    const interpretation = bestOf(
      handInput('19m19p19s1234567z1m', '1m', {
        doraIndicators: ['9m'],
      }),
    );
    expect(interpretation.dora.dora).toBe(2);
    expect(interpretation.han).toBe(26);
  });

  it('pays 大四喜 as a double yakuman', () => {
    const interpretation = bestOf(
      handInput('111z222z333z99m', '9m', {
        melds: [
          {
            calledIndex: 0,
            from: 'west',
            kind: 'pon',
            tiles: ['4z', '4z', '4z'],
          },
        ],
      }),
    );
    expect(yakuNames(interpretation)).toEqual(['daisuushii']);
    expect(interpretation.yakuHan).toBe(26);
    expect(interpretation.limit).toBe('double-yakuman');
    expect(interpretation.basicPoints).toBe(16000);
    expect(interpretation.payment.ron?.amount).toBe(64000);
  });

  it('pays 純正九蓮宝燈 as a double yakuman', () => {
    const interpretation = bestOf(handInput('1112345678999m5m', '5m'));
    expect(yakuNames(interpretation)).toEqual(['chuuren-poutou']);
    expect(interpretation.limit).toBe('double-yakuman');
    expect(interpretation.payment.ron?.amount).toBe(64000);
  });

  it('pays a tenhou and a chiihou as a single yakuman', () => {
    const dealer = bestOf(
      handInput('234m456m678p34s55p5s', '5s', {
        seatWind: 'east',
        tenhou: true,
        winMethod: 'tsumo',
      }),
    );
    expect(yakuNames(dealer)).toEqual(['tenhou']);
    expect(dealer.han).toBe(13);
    expect(dealer.limit).toBe('yakuman');
    expect(dealer.payment.tsumo).toEqual({
      fromDealer: 0,
      fromEachNonDealer: 16000,
    });
    expect(dealer.payment.fromPlayers).toBe(48000);

    const honba = bestOf(
      handInput('234m456m678p34s55p5s', '5s', {
        honba: 2,
        seatWind: 'east',
        tenhou: true,
        winMethod: 'tsumo',
      }),
    );
    expect(honba.payment.tsumo).toEqual({
      fromDealer: 0,
      fromEachNonDealer: 16200,
    });
    expect(honba.payment.fromPlayers).toBe(48600);

    const child = bestOf(
      handInput('234m456m678p34s55p5s', '5s', {
        chiihou: true,
        winMethod: 'tsumo',
      }),
    );
    expect(yakuNames(child)).toEqual(['chiihou']);
    expect(child.han).toBe(13);
    expect(child.payment.tsumo).toEqual({
      fromDealer: 16000,
      fromEachNonDealer: 8000,
    });
    expect(child.payment.fromPlayers).toBe(32000);
  });

  it('drops ordinary yaku from a yakuman hand so yakuHan matches han', () => {
    const interpretation = bestOf(
      handInput('19m19p19s1234567z1m', '1m', { riichi: true }),
    );
    expect(yakuNames(interpretation)).toEqual(['kokushi-musou']);
    expect(interpretation.yakuHan).toBe(26);
    expect(interpretation.han).toBe(26);
    expect(interpretation.basicPoints).toBe(16000);
    expect(interpretation.payment.ron?.amount).toBe(64000);
  });

  it('caps a five-stack yakuman at the quadruple tier', () => {
    // 四暗刻単騎 (2) + 大四喜 (2) + 字一色 (1); the point table stops at four.
    const interpretation = bestOf(handInput('111z222z333z444z55z', '5z'));
    expect(yakuNames(interpretation).toSorted()).toEqual([
      'daisuushii',
      'suuankou',
      'tsuuiisou',
    ]);
    expect(interpretation.limit).toBe('quadruple-yakuman');
    expect(interpretation.yakuHan).toBe(52);
    expect(interpretation.han).toBe(52);
    expect(interpretation.basicPoints).toBe(32000);
    expect(interpretation.payment.ron?.amount).toBe(128000);
  });

  it('ranks every interpretation by payout', () => {
    const result = score(handInput('111m222m333m444m55p', '5p'));
    expect(result.interpretations.length).toBeGreaterThan(1);
    const receipts = result.interpretations.map(
      hit => hit.payment.totalReceipt,
    );
    expect(receipts).toEqual(receipts.toSorted((left, right) => right - left));
    expect(result.best).toBe(result.interpretations[0]);
  });

  it('counts 13 or more han as a single kazoe yakuman', () => {
    const interpretation = bestOf(
      handInput('123m123m456m789m99m', '9m', {
        doraIndicators: ['8m'],
        riichi: true,
      }),
    );
    expect(interpretation.yakuHan).toBe(11);
    expect(interpretation.han).toBe(14);
    expect(interpretation.limit).toBe('yakuman');
    expect(interpretation.basicPoints).toBe(8000);
    expect(interpretation.payment.ron?.amount).toBe(32000);
  });
});

describe('dora', () => {
  it('counts 表/裏/赤 separately and adds them to han', () => {
    const interpretation = bestOf(
      handInput('234m456m678p34s0p5p5s', '5s', {
        doraIndicators: ['4p'],
        riichi: true,
        uraIndicators: ['3s'],
      }),
    );
    expect(interpretation.dora).toEqual({
      aka: 1,
      dora: 2,
      kita: 0,
      total: 4,
      ura: 1,
    });
    expect(interpretation.yakuHan).toBe(3);
    expect(interpretation.han).toBe(7);
    expect(interpretation.limit).toBe('haneman');
    expect(interpretation.payment.ron?.amount).toBe(12000);
  });

  it('reveals ura dora only after a riichi win', () => {
    const interpretation = bestOf(
      handInput('234m456m678p34s0p5p5s', '5s', {
        doraIndicators: ['4p'],
        uraIndicators: ['3s'],
      }),
    );
    expect(interpretation.dora.ura).toBe(0);
    expect(interpretation.dora.total).toBe(3);
    expect(interpretation.han).toBe(5);
  });
});

describe('red fives in a run', () => {
  it('keeps sanshoku when a closed run holds the red five', () => {
    const interpretation = bestOf(handInput('046m234456p456s77z', '6m'));
    expect(yakuNames(interpretation)).toEqual(['sanshoku']);
    expect(interpretation.yakuHan).toBe(2);
    expect(interpretation.dora.aka).toBe(1);
    expect(interpretation.han).toBe(3);
    expect(interpretation.fu).toBe(40);
  });

  it('keeps sanshoku when an open chi holds the red five', () => {
    const interpretation = bestOf(
      handInput('234456p456s77z', '5s', {
        melds: [
          {
            calledIndex: 1,
            from: 'east',
            kind: 'chi',
            tiles: ['4m', '0m', '6m'],
          },
        ],
      }),
    );
    expect(yakuNames(interpretation)).toEqual(['sanshoku']);
    expect(interpretation.yakuHan).toBe(1);
    expect(interpretation.dora.aka).toBe(1);
    expect(interpretation.han).toBe(2);
    expect(interpretation.fu).toBe(30);
  });
});

describe('honba and riichi sticks', () => {
  it('adds honba to every payer and the pot to the winner', () => {
    const interpretation = bestOf(
      handInput('234m456m678p34s55p5s', '5s', {
        honba: 2,
        riichiSticks: 1,
      }),
    );
    expect(interpretation.han).toBe(2);
    expect(interpretation.payment.ron?.amount).toBe(2600);
    expect(interpretation.payment.riichiStickBonus).toBe(1000);
    expect(interpretation.payment.fromPlayers).toBe(2600);
    expect(interpretation.payment.totalReceipt).toBe(3600);
  });

  it('adds honba to each tsumo payer', () => {
    const interpretation = bestOf(
      handInput('234m456m678p34s55p5s', '5s', {
        honba: 1,
        winMethod: 'tsumo',
      }),
    );
    expect(interpretation.payment.tsumo).toEqual({
      fromDealer: 1400,
      fromEachNonDealer: 800,
    });
  });
});

describe('sanma', () => {
  const openChinitsu: MeldInput = {
    calledIndex: 0,
    from: 'west',
    kind: 'pon',
    tiles: ['8p', '8p', '8p'],
  };
  it('pays mangan to a child and the dealer on a ron', () => {
    const child = bestOf(
      handInput('123p456p345p55p', '5p', {
        melds: [openChinitsu],
        rule: 'sanma',
      }),
    );
    expect(yakuNames(child)).toEqual(['chinitsu']);
    expect(child.han).toBe(5);
    expect(child.limit).toBe('mangan');
    expect(child.payment.ron?.amount).toBe(8000);

    const dealer = bestOf(
      handInput('123p456p345p55p', '5p', {
        melds: [openChinitsu],
        rule: 'sanma',
        seatWind: 'east',
      }),
    );
    expect(dealer.payment.ron?.amount).toBe(12000);
  });

  it('pays a child mangan tsumo from two players', () => {
    const interpretation = bestOf(
      handInput('123p123p456p345s55s', '5s', {
        ippatsu: true,
        riichi: true,
        rule: 'sanma',
        winMethod: 'tsumo',
      }),
    );
    expect(interpretation.han).toBe(5);
    expect(interpretation.payment.tsumo).toEqual({
      fromDealer: 4000,
      fromEachNonDealer: 2000,
    });
    expect(interpretation.payment.fromPlayers).toBe(6000);
  });

  it('pays a dealer mangan tsumo from the two other players', () => {
    const interpretation = bestOf(
      handInput('123p123p456p345s55s', '5s', {
        ippatsu: true,
        riichi: true,
        rule: 'sanma',
        seatWind: 'east',
        winMethod: 'tsumo',
      }),
    );
    expect(interpretation.limit).toBe('mangan');
    expect(interpretation.payment.tsumo).toEqual({
      fromDealer: 0,
      fromEachNonDealer: 4000,
    });
    expect(interpretation.payment.fromPlayers).toBe(8000);
  });

  it('counts extracted 北 as indicator dora of a 3z indicator', () => {
    const interpretation = bestOf(
      handInput('234p456p789p234s5p5p', '5p', {
        doraIndicators: ['3z'],
        kita: 2,
        riichi: true,
        rule: 'sanma',
      }),
    );
    expect(interpretation.dora).toEqual({
      aka: 0,
      dora: 2,
      kita: 2,
      total: 4,
      ura: 0,
    });
    expect(interpretation.han).toBe(interpretation.yakuHan + 4);
  });

  it('counts extracted 北 as ura dora of a 3z ura indicator', () => {
    const interpretation = bestOf(
      handInput('234p456p789p234s5p5p', '5p', {
        kita: 2,
        riichi: true,
        rule: 'sanma',
        uraIndicators: ['3z'],
      }),
    );
    expect(interpretation.dora).toEqual({
      aka: 0,
      dora: 0,
      kita: 2,
      total: 4,
      ura: 2,
    });
  });

  it('counts 北 and kan tiles as dora without changing the yaku', () => {
    const interpretation = bestOf(
      handInput('234s55s', '5s', {
        doraIndicators: ['1m'],
        kita: 2,
        melds: [
          { kind: 'ankan', tiles: ['9m', '9m', '9m', '9m'] },
          { kind: 'ankan', tiles: ['1p', '1p', '1p', '1p'] },
          { kind: 'ankan', tiles: ['2p', '2p', '2p', '2p'] },
        ],
        rule: 'sanma',
      }),
    );
    expect(yakuNames(interpretation)).toContain('sankantsu');
    expect(interpretation.yaku.find(hit => hit.name === 'sankantsu')?.han).toBe(
      2,
    );
    expect(interpretation.dora.kita).toBe(2);
    // In sanma a 1m indicator wraps onto 9m; the 9m kan holds four of them.
    expect(interpretation.dora.dora).toBe(4);
    expect(interpretation.dora.total).toBe(6);
    expect(interpretation.han).toBe(interpretation.yakuHan + 6);
    expect(interpretation.limit).toBe('baiman');
  });

  it('wraps a 1m indicator onto 9m', () => {
    const interpretation = bestOf(
      handInput('999m999p123s456s55s', '6s', {
        doraIndicators: ['1m'],
        riichi: true,
        rule: 'sanma',
      }),
    );
    expect(interpretation.dora.dora).toBe(3);
    expect(interpretation.dora.total).toBe(3);
    expect(interpretation.han).toBe(4);
    expect(interpretation.payment.ron?.amount).toBe(8000);
  });
});

describe('situations', () => {
  const KAN: MeldInput = { kind: 'ankan', tiles: ['1m', '1m', '1m', '1m'] };

  it('accepts rinshan after a kan', () => {
    const interpretation = bestOf(
      handInput('234s567s999s55s', '5s', {
        melds: [KAN],
        rinshan: true,
        winMethod: 'tsumo',
      }),
    );
    expect(yakuNames(interpretation)).toEqual([
      'rinshan-kaihou',
      'menzen-tsumo',
    ]);
  });

  it('accepts chankan ron on a hand with no kan of its own', () => {
    // Chankan robs another player's kan, never one in the winner's hand.
    const interpretation = bestOf(
      handInput('234m456m678p34s55p5s', '5s', { chankan: true }),
    );
    expect(yakuNames(interpretation)).toContain('chankan');
    expect(interpretation.han).toBe(3);
  });

  it('accepts a kokushi ron that robs an ankan', () => {
    // The winner holds no 1m, so the robbed kan's fourth copy completes it.
    const interpretation = bestOf(
      handInput('19m19p19s1234567z9m', '1m', { chankan: true }),
    );
    expect(yakuNames(interpretation)).toEqual(['kokushi-musou']);
    expect(interpretation.limit).toBe('yakuman');
  });

  it('accepts rinshan after a 北 set aside in sanma', () => {
    const pon: MeldInput = {
      calledIndex: 0,
      from: 'west',
      kind: 'pon',
      tiles: ['1p', '1p', '1p'],
    };
    const interpretation = bestOf(
      handInput('234s567s999s55s', '5s', {
        kita: 1,
        melds: [pon],
        rinshan: true,
        rule: 'sanma',
        winMethod: 'tsumo',
      }),
    );
    expect(yakuNames(interpretation)).toContain('rinshan-kaihou');
  });

  it('keeps 三槓子 at 2 han in yonma', () => {
    const interpretation = bestOf(
      handInput('234s55s', '5s', {
        melds: [
          { kind: 'ankan', tiles: ['9m', '9m', '9m', '9m'] },
          { kind: 'ankan', tiles: ['1p', '1p', '1p', '1p'] },
          { kind: 'ankan', tiles: ['2p', '2p', '2p', '2p'] },
        ],
      }),
    );
    expect(interpretation.yaku.find(hit => hit.name === 'sankantsu')?.han).toBe(
      2,
    );
    expect(interpretation.limit).toBe('mangan');
  });
});

describe('validation', () => {
  it('rejects a hand without a yaku even when it holds dora', () => {
    const noYaku = [
      'Hand has no yaku, so it is not a winning hand. Dora alone cannot win.',
    ];
    expect(engineErrorsOf(handInput('123m456m789p123s55z', '1s'))).toEqual(
      noYaku,
    );
    expect(
      engineErrorsOf(
        handInput('123m456m789p123s55z', '1s', { doraIndicators: ['4z'] }),
      ),
    ).toEqual(noYaku);
  });

  it('rejects wrong hand sizes', () => {
    expect(codesOf(handInput('123m456m789p11s', '1s'))).toEqual(['hand-size']);
  });

  it('rejects a fifth copy of a tile', () => {
    expect(codesOf(handInput('11111m234p567p99s1s', '1s'))).toContain(
      'tile-copy-limit',
    );
  });

  it('rejects tiles that the rule kind does not stock', () => {
    expect(
      codesOf(handInput('234s456s678s33z0m55s', '5s', { rule: 'sanma' })),
    ).toContain('tile-not-in-rule');
    expect(
      codesOf(
        handInput('234s456s678s55s', '5s', {
          melds: [
            {
              calledIndex: 0,
              from: 'west',
              kind: 'chi',
              tiles: ['2p', '3p', '4p'],
            },
          ],
          rule: 'sanma',
        }),
      ),
    ).toContain('sanma-has-no-chi');
  });

  it('rejects win method flags that contradict each other', () => {
    const base = '234m456m678p34s55p5s';
    expect(codesOf(handInput(base, '5s', { haitei: true }))).toContain(
      'haitei-needs-tsumo',
    );
    expect(
      codesOf(handInput(base, '5s', { chankan: true, winMethod: 'tsumo' })),
    ).toContain('chankan-needs-ron');
    expect(
      codesOf(
        handInput(base, '5s', {
          from: 'west',
          rinshan: true,
          winMethod: 'tsumo',
        }),
      ),
    ).toContain('tsumo-has-discarder');
  });

  it('validates the ron discarder', () => {
    const base = '234m456m678p34s55p5s';
    expect(codesOf(handInput(base, '5s', { from: undefined }))).toContain(
      'ron-needs-discarder',
    );
    expect(codesOf(handInput(base, '5s', { from: 'south' }))).toContain(
      'ron-from-self',
    );
    expect(
      codesOf(handInput(base, '5s', { from: 'north', rule: 'sanma' })),
    ).toContain('seat-not-in-rule');
  });

  it('rejects 北 outside sanma', () => {
    const base = '234m456m678p34s55p5s';
    expect(codesOf(handInput(base, '5s', { kita: 1 }))).toEqual([
      'kita-needs-sanma',
    ]);
  });

  it('rejects chi from any seat but the previous one', () => {
    expect(
      codesOf(
        handInput('234m456m678p55p', '4m', {
          melds: [
            {
              calledIndex: 0,
              from: 'west',
              kind: 'chi',
              tiles: ['2s', '3s', '4s'],
            },
          ],
        }),
      ),
    ).toEqual(['chi-wrong-caller']);
  });

  it('rejects malformed melds', () => {
    const base = '234m456m678p55p';
    expect(
      codesOf(
        handInput(base, '4m', {
          melds: [
            {
              calledIndex: 0,
              from: 'west',
              kind: 'pon',
              tiles: ['1z', '2z', '3z'],
            },
          ],
        }),
      ),
    ).toContain('meld-not-identical');
    expect(
      codesOf(
        handInput(base, '4m', {
          melds: [
            { from: 'west', kind: 'ankan', tiles: ['1z', '1z', '1z', '1z'] },
          ],
        }),
      ),
    ).toContain('ankan-has-caller');
  });

  it('accepts a strictly normal hand', () => {
    expect(score(handInput('234m456m678p34s55p5s', '5s')).valid).toBe(true);
  });

  it('caps the dora and ura indicators at five', () => {
    const indicators: Tile[] = ['1z', '2z', '3z', '5z', '6z', '7z'];
    expect(
      codesOf(
        handInput('234m456m678p34s55p5s', '5s', {
          doraIndicators: indicators,
        }),
      ),
    ).toContain('dora-indicator-limit');
    expect(
      codesOf(
        handInput('234m456m678p34s55p5s', '5s', {
          riichi: true,
          uraIndicators: indicators,
        }),
      ),
    ).toContain('ura-indicator-limit');
  });

  it('counts indicators as physical copies of a tile', () => {
    // The hand holds two 5p; two more indicators leave no fourth copy behind.
    expect(
      codesOf(
        handInput('234m456m678p34s55p5s', '5s', {
          doraIndicators: ['5p', '5p', '5p'],
        }),
      ),
    ).toContain('tile-copy-limit');
    expect(codesOf(handInput('234m456m678p34s0p0p5s', '5s'))).toContain(
      'red-five-limit',
    );
  });

  it('limits red fives per suit without touching the plain copies', () => {
    // Three plain 5p are within the four copies a tile has.
    expect(score(handInput('234m456m678p34s55p5s', '5s')).valid).toBe(true);
    // One red 5p beside two plain ones is still a single red five.
    expect(score(handInput('234m406p678p34s55p5s', '5s')).valid).toBe(true);
    // Two red fives of the same suit cannot exist.
    expect(codesOf(handInput('234m456m678p34s0p0p5s', '5s'))).toContain(
      'red-five-limit',
    );
  });

  it('bounds the 北 of a sanma hand', () => {
    expect(
      codesOf(handInput('234s456s678s55s', '5s', { kita: 5, rule: 'sanma' })),
    ).toContain('kita-range');
    // Three 北 in a pon plus two set aside is a fifth north tile.
    expect(
      codesOf(
        handInput('123p456p789s55s', '5s', {
          kita: 2,
          melds: [
            {
              calledIndex: 0,
              from: 'west',
              kind: 'pon',
              tiles: ['4z', '4z', '4z'],
            },
          ],
          rule: 'sanma',
        }),
      ),
    ).toContain('tile-copy-limit');
  });

  it('counts 拔北 among the four physical 北 copies', () => {
    // Two 北 set aside, a 4z pair in hand and a 4z indicator is a fifth north.
    expect(
      codesOf(
        handInput('123p456p789p555p44z', '5p', {
          doraIndicators: ['4z'],
          kita: 2,
          rule: 'sanma',
        }),
      ),
    ).toContain('tile-copy-limit');
    // Four 北 set aside are legal when nothing else holds a north.
    expect(
      codesOf(
        handInput('234p456p789p234s5p5p', '5p', {
          kita: 4,
          rule: 'sanma',
        }),
      ),
    ).toEqual([]);
  });

  it('validates the round wind against the seats of the rule', () => {
    expect(
      codesOf(
        handInput('234m456m678p34s55p5s', '5s', {
          roundWind: 'north',
          rule: 'sanma',
        }),
      ),
    ).toContain('round-wind-not-in-rule');
  });

  it('rejects win flags that no hand could produce', () => {
    const base = '234m456m678p34s55p5s';
    const errorsOf = (overrides: Partial<HandInput>): ValidationCode[] =>
      codesOf(handInput(base, '5s', overrides));

    expect(errorsOf({ rinshan: true, winMethod: 'tsumo' })).toContain(
      'rinshan-needs-kan',
    );
    expect(errorsOf({ chankan: true })).toEqual([]);
    expect(errorsOf({ chankan: true, houtei: true })).toContain(
      'houtei-chankan-conflict',
    );
    expect(
      errorsOf({ haitei: true, houtei: true, winMethod: 'tsumo' }),
    ).toContain('haitei-houtei-conflict');
    expect(
      errorsOf({ haitei: true, rinshan: true, winMethod: 'tsumo' }),
    ).toContain('haitei-rinshan-conflict');
    expect(
      errorsOf({
        chiihou: true,
        seatWind: 'east',
        tenhou: true,
        winMethod: 'tsumo',
      }),
    ).toContain('tenhou-chiihou-conflict');
    expect(
      errorsOf({
        riichi: true,
        seatWind: 'east',
        tenhou: true,
        winMethod: 'tsumo',
      }),
    ).toContain('tenhou-riichi-conflict');
    expect(errorsOf({ doubleRiichi: true })).toContain(
      'double-riichi-needs-riichi',
    );
    expect(errorsOf({ ippatsu: true })).toContain('ippatsu-needs-riichi');
  });

  it('rejects chankan when the hand holds the winning tile', () => {
    const closedHeld = handInput('234m456m678p345s55s', '5s', {
      chankan: true,
    });
    expect(codesOf(closedHeld)).toContain('chankan-winning-tile-held');

    // A red five and a plain five are the same tile for this check.
    const redHeld = handInput('234m406m678p345s55m', '0m', { chankan: true });
    expect(codesOf(redHeld)).toContain('chankan-winning-tile-held');
    const plainHeld = handInput('234m456m678p345s05m', '5m', {
      chankan: true,
    });
    expect(codesOf(plainHeld)).toContain('chankan-winning-tile-held');

    const meldHeld = handInput('234m456m55p345s', '5s', {
      chankan: true,
      melds: [
        {
          calledIndex: 0,
          from: 'east',
          kind: 'chi',
          tiles: ['3s', '4s', '5s'],
        },
      ],
    });
    expect(codesOf(meldHeld)).toContain('chankan-winning-tile-held');
  });

  it('rejects tenhou and chiihou beside melds, rinshan and haitei', () => {
    const ankan: MeldInput = { kind: 'ankan', tiles: ['1z', '1z', '1z', '1z'] };
    expect(
      codesOf(
        handInput('234m456m678s5p5p', '5p', {
          melds: [ankan],
          seatWind: 'east',
          tenhou: true,
          winMethod: 'tsumo',
        }),
      ),
    ).toContain('tenhou-meld-conflict');
    expect(
      codesOf(
        handInput('234m456m678p34s55p5s', '5s', {
          chiihou: true,
          rinshan: true,
          winMethod: 'tsumo',
        }),
      ),
    ).toContain('tenhou-rinshan-conflict');
    expect(
      codesOf(
        handInput('234m456m678p34s55p5s', '5s', {
          haitei: true,
          seatWind: 'east',
          tenhou: true,
          winMethod: 'tsumo',
        }),
      ),
    ).toContain('tenhou-haitei-conflict');
  });

  it('keeps ippatsu beside a 北 set aside before the riichi', () => {
    const input = handInput('234p456p789p234s5p5p', '5p', {
      ippatsu: true,
      kita: 1,
      riichi: true,
      rule: 'sanma',
    });
    expect(codesOf(input)).toEqual([]);
    expect(yakuNames(bestOf(input))).toContain('ippatsu');
  });

  it('rejects tenhou and chiihou beside a 北 set aside', () => {
    expect(
      codesOf(
        handInput('234p456p789p234s5p5p', '5p', {
          chiihou: true,
          kita: 1,
          rule: 'sanma',
          seatWind: 'south',
          winMethod: 'tsumo',
        }),
      ),
    ).toContain('tenhou-kita-conflict');
  });

  it('counts ura indicator copies toward the physical limits while riichi is off', () => {
    // The hand holds two 5p; three ura copies would be five in total.
    const tooMany = handInput('234m456m678p34s55p5s', '5s', {
      uraIndicators: ['5p', '5p', '5p'],
    });
    expect(codesOf(tooMany)).toContain('tile-copy-limit');
    // A second red five in the ura row is impossible regardless of riichi.
    const red = handInput('234m456m678p34s0p5s', '5s', {
      uraIndicators: ['0p'],
    });
    expect(codesOf(red)).toContain('red-five-limit');
    // Four 5p in the hand are legal while the ura row holds another tile.
    const legal = handInput('234p345p555p678s22s', '2s', {
      doraIndicators: ['1m'],
      uraIndicators: ['3z'],
    });
    expect(codesOf(legal)).toEqual([]);
    expect(validateHandInput(legal).warnings.map(issue => issue.code)).toEqual([
      'ura-needs-riichi',
    ]);
  });

  it('does not score a hand whose winning tile is not set yet', () => {
    const input = handInput('123m456m789p123s11p', '1p', {
      winningTileSet: false,
    });
    expect(codesOf(input)).toContain('hand-size');
    expect(scoreHand(input).valid).toBe(false);
  });

  it('keeps ippatsu beside an own ankan', () => {
    const interpretation = bestOf(
      handInput('234m456m678s5p5p', '5p', {
        ippatsu: true,
        melds: [{ kind: 'ankan', tiles: ['1z', '1z', '1z', '1z'] }],
        riichi: true,
      }),
    );
    expect(yakuNames(interpretation)).toContain('ippatsu');
  });

  it('rejects rule switches outside their possible values', () => {
    const rules: RuleOptions = {
      ...SOUL_RULES,
      doubleWindPairFu: 3 as 2 | 4,
      kansaiChiitoitsu: 'no' as unknown as boolean,
      openPinfuMinimumFu: 25 as 20 | 30,
    };
    const errors = codesOf(handInput('234m456m678p34s55p5s', '5s', { rules }));
    expect(errors).toContain('rule-switch-not-allowed');
    expect(errors).toContain('rule-switch-not-boolean');
  });

  it('rejects riichi and ippatsu on an open hand', () => {
    const pon: MeldInput = {
      calledIndex: 0,
      from: 'west',
      kind: 'pon',
      tiles: ['3p', '3p', '3p'],
    };
    expect(
      codesOf(
        handInput('234m456m678s5p5p', '5p', {
          melds: [pon],
          riichi: true,
        }),
      ),
    ).toEqual(['riichi-needs-closed-hand']);
    expect(
      codesOf(
        handInput('234m456m678s5p5p', '5p', {
          ippatsu: true,
          melds: [pon],
        }),
      ),
    ).toEqual(['ippatsu-needs-riichi']);
  });

  it('keeps riichi legal beside an ankan', () => {
    const interpretation = bestOf(
      handInput('234m456m678s5p5p', '5p', {
        melds: [{ kind: 'ankan', tiles: ['1z', '1z', '1z', '1z'] }],
        riichi: true,
      }),
    );
    expect(yakuNames(interpretation)).toContain('riichi');
  });

  it('warns that ura indicators cannot outnumber the dora indicators', () => {
    const { errors, warnings } = validateHandInput(
      handInput('234m456m678p34s55p5s', '5s', {
        doraIndicators: ['3s'],
        riichi: true,
        uraIndicators: ['3s', '4s'],
      }),
    );
    expect(errors).toEqual([]);
    expect(warnings.map(issue => issue.code)).toEqual(['ura-exceeds-dora']);
  });

  it('warns that ura indicators need a riichi win', () => {
    const { errors, warnings } = validateHandInput(
      handInput('234m456m678p34s55p5s', '5s', {
        doraIndicators: ['3s'],
        uraIndicators: ['3s'],
      }),
    );
    expect(errors).toEqual([]);
    expect(warnings.map(issue => issue.code)).toEqual(['ura-needs-riichi']);
  });

  it('warns when dora indicators outnumber the initial flip and own kans', () => {
    const noKan = validateHandInput(
      handInput('234m456m678p34s55p5s', '5s', {
        doraIndicators: ['3s', '4s'],
      }),
    );
    expect(noKan.errors).toEqual([]);
    expect(noKan.warnings.map(issue => issue.code)).toEqual([
      'dora-indicator-exceeds-kans',
    ]);
    // One ankan pays for the second indicator.
    const ankan = validateHandInput(
      handInput('234m456m678p55p', '4m', {
        doraIndicators: ['3s', '4s'],
        melds: [{ kind: 'ankan', tiles: ['1m', '1m', '1m', '1m'] }],
      }),
    );
    expect(ankan.errors).toEqual([]);
    expect(ankan.warnings).toEqual([]);
  });
});
