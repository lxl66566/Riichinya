/**
 * The 役一覧 drawings are hand-authored, so this oracle scores every scorable
 * example back through the engine: a wrong tile or a mismatched wait fails here
 * instead of shipping a picture that does not produce its yaku.
 */
import type { YakuName } from 'riichi-score';
import { describe, expect, it } from 'vitest';

import { SOUL_RULES } from './rules';
import { scoreHand } from './scoring';
import { parseTiles } from './tiles';
import type { HandInput, MeldInput, Tile } from './types';
import { YAKU_ROWS, type YakuRow, yakuMeta } from './yaku-catalog';

/**
 * Win conditions the drawing cannot express. Every other yaku scores from the
 * tiles alone (kans become ankan melds).
 */
const CONDITIONS: Partial<Record<YakuName, Partial<HandInput>>> = {
  chankan: { chankan: true },
  chiihou: { chiihou: true, from: undefined, winMethod: 'tsumo' },
  'double-riichi': { doubleRiichi: true, riichi: true },
  haitei: { from: undefined, haitei: true, winMethod: 'tsumo' },
  houtei: { houtei: true },
  ippatsu: { ippatsu: true, riichi: true },
  'menzen-tsumo': { from: undefined, winMethod: 'tsumo' },
  riichi: { riichi: true },
  'round-wind': { roundWind: 'east' },
  'seat-wind': { seatWind: 'south' },
  // Ron on the triplet would count it as open, so the four concealed triplets need a tsumo.
  suuankou: { from: undefined, winMethod: 'tsumo' },
  tenhou: {
    from: undefined,
    seatWind: 'east',
    tenhou: true,
    winMethod: 'tsumo',
  },
};

/** Variants share their base yaku in the engine; 単騎 and 九面 differ by limit. */
const VARIANT_ENGINE_NAMES: Record<string, YakuName> = {
  四暗刻单骑: 'suuankou',
  纯正九莲宝灯: 'chuuren-poutou',
};

/**
 * 岭上开花 needs a kan replacement draw the strip does not show, 十三面 has no
 * single winning tile, and 流局满贯 illustrates discards rather than a hand.
 */
const UNSCORED = ['岭上开花', '国士无双十三面', '流局满贯'];

/** Four concealed kans would stack 四暗刻単騎 on the 四杠子 drawing; open them. */
const OPEN_KAN_ROWS = new Set(['四杠子']);

function expectedName(row: YakuRow): YakuName {
  if ('key' in row) return row.key;
  const name = VARIANT_ENGINE_NAMES[yakuMeta(row).zh];
  if (name === undefined) {
    throw new Error(`no engine yaku mapped for ${yakuMeta(row).zh}`);
  }
  return name;
}

function inputFor(row: YakuRow, winning: Tile): HandInput {
  const groups = row.example.groups.map(group => parseTiles(group));
  const open = OPEN_KAN_ROWS.has(yakuMeta(row).zh);
  const melds: MeldInput[] = groups
    .filter(group => group.length === 4)
    .map(tiles =>
      open
        ? { calledIndex: 0, from: 'west', kind: 'daiminkan', tiles }
        : { kind: 'ankan', tiles },
    );
  const concealed = groups.filter(group => group.length !== 4).flat();
  const index = concealed.indexOf(winning);
  if (index === -1) {
    throw new Error(`${yakuMeta(row).zh}: ring a tile outside the kans`);
  }
  concealed.splice(index, 1);

  return {
    chankan: false,
    chiihou: false,
    closedTiles: concealed,
    doraIndicators: [],
    doubleRiichi: false,
    from: 'west',
    haitei: false,
    honba: 0,
    houtei: false,
    ippatsu: false,
    kita: 0,
    melds,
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
    winningTile: winning,
    ...('key' in row ? CONDITIONS[row.key] : {}),
  };
}

function scoredRows(): YakuRow[] {
  return YAKU_ROWS.filter(row => !UNSCORED.includes(yakuMeta(row).zh));
}

describe('YAKU_ROWS example hands', () => {
  it('leaves only the conditions a drawing cannot show unscored', () => {
    expect(
      YAKU_ROWS.filter(row => !scoredRows().includes(row)).map(
        row => yakuMeta(row).zh,
      ),
    ).toEqual(UNSCORED);
  });

  it('scores every example to its own yaku', () => {
    for (const row of scoredRows()) {
      const winning = row.example.winning;
      if (winning === undefined) {
        throw new Error(`${yakuMeta(row).zh}: no winning tile to score`);
      }
      const { best } = scoreHand(inputFor(row, winning));
      if (best === undefined) {
        throw new Error(`${yakuMeta(row).zh}: example is not a winning hand`);
      }
      expect(best.yaku.map(hit => hit.name)).toContain(expectedName(row));
    }
  });

  it('pays the declared multiplier on every yakuman example', () => {
    for (const row of scoredRows().filter(
      entry => entry.yakumanMultiplier > 0,
    )) {
      const winning = row.example.winning;
      if (winning === undefined) {
        throw new Error(`${yakuMeta(row).zh}: no winning tile to score`);
      }
      const { best } = scoreHand(inputFor(row, winning));
      expect(
        best?.limit,
        `${yakuMeta(row).zh} should pay ${String(row.yakumanMultiplier)} yakuman`,
      ).toBe(row.yakumanMultiplier === 2 ? 'double-yakuman' : 'yakuman');
    }
  });
});
