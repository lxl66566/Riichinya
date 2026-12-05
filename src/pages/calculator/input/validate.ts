/**
 * Validation for the calculator's hand input. Errors block the calculate
 * button; warnings only explain unusual but legal combinations.
 */
import type { HandInput } from '../../../core/types';
import {
  MAX_DORA_INDICATORS,
  MAX_HONBA,
  MAX_KITA,
  MAX_MELDS,
  MAX_RIICHI_STICKS,
  MELD_LABELS,
  akaTiles,
  copyKey,
  countCopies,
  handTileCount,
  concealedCapacity,
  inputTiles,
  isTileLegal,
  kamichaOf,
  meldTileCount,
  tileRank,
  tileSuit,
} from './hand';

export interface HandIssue {
  level: HandIssueLevel;
  message: string;
}

export type HandIssueLevel = 'error' | 'warning';

/** Issues blocking the calculate button plus non-blocking hints. */
export function validateHandInput(input: HandInput): HandIssue[] {
  const issues: HandIssue[] = [];
  const error = (message: string): void => {
    issues.push({ level: 'error', message });
  };
  const warning = (message: string): void => {
    issues.push({ level: 'warning', message });
  };
  const count = handTileCount(input);
  const capacity = concealedCapacity(input);
  if (count !== capacity) {
    error(
      count < capacity
        ? `还需 ${String(capacity - count)} 张牌`
        : `手牌超出 ${String(count - capacity)} 张`,
    );
  }
  if (input.melds.length > MAX_MELDS) {
    error(
      `副露 ${String(input.melds.length)} 组，最多 ${String(MAX_MELDS)} 组`,
    );
  }
  if (input.doraIndicators.length > MAX_DORA_INDICATORS) {
    error('表ドラ表示牌最多 5 张');
  }
  if (input.uraIndicators.length > MAX_DORA_INDICATORS) {
    error('裏ドラ表示牌最多 5 张');
  }
  if (input.honba < 0 || input.honba > MAX_HONBA) {
    error('本场范围 0-10');
  }
  if (input.riichiSticks < 0 || input.riichiSticks > MAX_RIICHI_STICKS) {
    error('供托范围 0-10');
  }
  if (input.rule !== 'sanma' && input.kita > 0) {
    error('四麻没有抜き北');
  }
  if (input.kita < 0 || input.kita > MAX_KITA) {
    error('抜き北范围 0-4');
  }
  const tiles = inputTiles(input);
  for (const tile of new Set(tiles.map(copyKey))) {
    const copies = countCopies(tiles, tile);
    if (copies > 4) {
      error(`${tile} 有 ${String(copies)} 张，超过 4 张`);
    }
  }
  for (const tile of akaTiles(input.rule)) {
    if (countCopies(tiles, tile) > 1) {
      error(`${tile} 赤ドラ超过 1 张`);
    }
  }
  for (const tile of tiles) {
    if (!isTileLegal(tile, input.rule)) {
      error(`${tile} 不适用于${input.rule === 'sanma' ? '三麻' : '四麻'}`);
    }
  }
  for (const [index, meld] of input.melds.entries()) {
    const label = `${MELD_LABELS[meld.kind]} ${String(index + 1)}`;
    const expected = meldTileCount(meld.kind);
    if (meld.tiles.length !== expected) {
      error(`${label} 需要 ${String(expected)} 张牌`);
      continue;
    }
    const normalized = meld.tiles.map(copyKey);
    if (meld.kind === 'chi') {
      const ranks = meld.tiles.map(tileRank);
      const suit = tileSuit(meld.tiles[0] ?? '1m');
      const consecutive = ranks.every(
        (rank, position) =>
          rank <= 7 &&
          rank === (ranks[0] ?? 0) + position &&
          tileSuit(meld.tiles[position] ?? '1m') === suit &&
          suit !== 'z',
      );
      if (!consecutive) {
        error(`${label} 不是顺子`);
      }
      if (meld.from !== kamichaOf(input.seatWind, input.rule)) {
        error(`${label} 只能吃上家`);
      }
    } else if (!normalized.every(tile => tile === normalized[0])) {
      error(`${label} 不是同一种牌`);
    }
    if (meld.kind !== 'ankan') {
      if (meld.from === undefined) {
        error(`${label} 缺少放铳者`);
      }
      if (
        meld.calledIndex === undefined ||
        meld.calledIndex < 0 ||
        meld.calledIndex >= meld.tiles.length
      ) {
        error(`${label} calledIndex 越界`);
      }
    } else if (meld.from !== undefined || meld.calledIndex !== undefined) {
      error(`${label} 暗槓不应有放铳者`);
    }
  }
  if (input.tenhou && input.chiihou) {
    error('天和与地和不能同时成立');
  }
  if ((input.tenhou || input.chiihou) && input.honba > 0) {
    error('天和/地和仅本场 0');
  }
  if (input.tenhou && input.seatWind !== 'east') {
    error('天和仅庄家');
  }
  if (input.chiihou && input.seatWind === 'east') {
    error('地和仅闲家');
  }
  if ((input.tenhou || input.chiihou) && input.riichi) {
    error('天和/地和不能立直');
  }
  if (input.chankan && input.rinshan) {
    error('槍槓与嶺上開花不能同时成立');
  }
  if (input.haitei && input.houtei) {
    error('海底摸月与河底撈魚不能同时成立');
  }
  if (input.doubleRiichi && !input.riichi) {
    error('ダブル立直需要立直');
  }
  const forcedTsumo =
    input.tenhou || input.chiihou || input.rinshan || input.haitei;
  const forcedRon = input.houtei || input.chankan;
  if (forcedTsumo && input.winMethod !== 'tsumo') {
    error('该和了方式只能自摸');
  }
  if (forcedRon && input.winMethod !== 'ron') {
    error('该和了方式只能荣和');
  }
  if (input.winMethod === 'tsumo' && input.from !== undefined) {
    error('自摸没有放铳者');
  }
  if (input.winMethod === 'ron' && input.from === undefined) {
    error('荣和需要选择放铳者');
  }
  if (input.winMethod === 'ron' && input.from === input.seatWind) {
    error('不能荣和自己的舍牌');
  }
  if (input.ippatsu && !input.riichi) {
    warning('一発通常需要立直');
  }
  if (
    input.rinshan &&
    !input.melds.some(meld => meld.kind !== 'chi' && meld.kind !== 'pon')
  ) {
    warning('嶺上開花需要杠');
  }
  if (input.chankan && !input.melds.some(meld => meld.kind === 'shouminkan')) {
    warning('槍槓需要加槓');
  }
  return issues;
}
