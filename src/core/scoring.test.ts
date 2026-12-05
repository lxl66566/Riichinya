import { describe, expect, it } from 'vitest';

import { SOUL_RULES } from './rules';
import { scoreHand } from './scoring';
import { parseTiles } from './tiles';
import type {
  HandInput,
  MeldInput,
  ScoreInterpretation,
  ScoreResult,
  Tile,
} from './types';

function bestOf(input: HandInput): ScoreInterpretation {
  const { best } = score(input);
  if (!best) throw new Error('expected a winning hand');
  return best;
}

function errorOf(input: HandInput): string[] {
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

  it('counts 北 and kan tiles as dora without changing the yaku', () => {
    const interpretation = bestOf(
      handInput('234s55s', '5s', {
        doraIndicators: ['9m'],
        kita: 2,
        melds: [
          { kind: 'ankan', tiles: ['1m', '1m', '1m', '1m'] },
          { kind: 'ankan', tiles: ['9m', '9m', '9m', '9m'] },
          { kind: 'ankan', tiles: ['1p', '1p', '1p', '1p'] },
        ],
        rule: 'sanma',
      }),
    );
    expect(yakuNames(interpretation)).toContain('sankantsu');
    expect(interpretation.yaku.find(hit => hit.name === 'sankantsu')?.han).toBe(
      2,
    );
    expect(interpretation.dora.kita).toBe(2);
    // The 1m kan holds four copies of the dora tile.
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

describe('validation', () => {
  it('rejects a hand without a yaku even when it holds dora', () => {
    expect(errorOf(handInput('123m456m789p123s55z', '1s'))).toEqual([
      'Hand has no yaku, so it is not a winning hand. Dora alone cannot win.',
    ]);
    expect(
      errorOf(
        handInput('123m456m789p123s55z', '1s', { doraIndicators: ['4z'] }),
      ),
    ).toEqual([
      'Hand has no yaku, so it is not a winning hand. Dora alone cannot win.',
    ]);
  });

  it('rejects wrong hand sizes', () => {
    const short = errorOf(handInput('123m456m789p11s', '1s'));
    expect(short).toEqual([
      'A winning hand has 14 tiles, found 11 with 0 melds.',
    ]);
  });

  it('rejects a fifth copy of a tile', () => {
    const errors = errorOf(handInput('11111m234p567p99s1s', '1s'));
    expect(errors).toContain('5 copies of 1m; only four exist.');
  });

  it('rejects tiles that the rule kind does not stock', () => {
    expect(
      errorOf(handInput('234s456s678s33z0m55s', '5s', { rule: 'sanma' })),
    ).toContain('0m is not used in sanma.');
    expect(
      errorOf(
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
    ).toContain('Sanma has no chi: chi 234p.');
  });

  it('rejects win method flags that contradict each other', () => {
    const base = '234m456m678p34s55p5s';
    expect(errorOf(handInput(base, '5s', { haitei: true }))).toContain(
      'Haitei is a tsumo win.',
    );
    expect(
      errorOf(handInput(base, '5s', { chankan: true, winMethod: 'tsumo' })),
    ).toContain('Chankan is a ron win.');
    expect(
      errorOf(
        handInput(base, '5s', {
          from: 'west',
          rinshan: true,
          winMethod: 'tsumo',
        }),
      ),
    ).toContain('A tsumo win has no discarder.');
  });

  it('validates the ron discarder', () => {
    const base = '234m456m678p34s55p5s';
    expect(errorOf(handInput(base, '5s', { from: undefined }))).toContain(
      'A ron win needs the seat that discarded the winning tile.',
    );
    expect(errorOf(handInput(base, '5s', { from: 'south' }))).toContain(
      'A player cannot win on their own discard.',
    );
    expect(
      errorOf(handInput(base, '5s', { from: 'north', rule: 'sanma' })),
    ).toContain('Seat north does not exist in sanma.');
  });

  it('rejects 北 outside sanma and called melds outside the seats', () => {
    const base = '234m456m678p34s55p5s';
    expect(errorOf(handInput(base, '5s', { kita: 1 }))).toContain(
      'Kita can only be declared in sanma.',
    );
    expect(
      errorOf(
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
    ).toEqual([
      expect.stringContaining(
        'A run was called from west, but a south seat can only chi from east.',
      ),
    ]);
  });

  it('rejects malformed melds', () => {
    const base = '234m456m678p55p';
    expect(
      errorOf(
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
    ).toContain('pon 123z is not a set of identical tiles.');
    expect(
      errorOf(
        handInput(base, '4m', {
          melds: [
            { from: 'west', kind: 'ankan', tiles: ['1z', '1z', '1z', '1z'] },
          ],
        }),
      ),
    ).toContain('An ankan is never called: ankan 1111z.');
  });

  it('accepts a strictly normal hand', () => {
    expect(score(handInput('234m456m678p34s55p5s', '5s')).valid).toBe(true);
  });
});
