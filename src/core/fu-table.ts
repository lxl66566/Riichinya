/**
 * Fu rules as displayed on the reference page, grouped the way a player decides
 * them (基本符 → 和了加符 → 待ち → 雀頭 → 面子).
 *
 * Rows carrying a `reason` map onto `FuReason` values the engine reports in
 * `fuEntries`; rows without one are zero-fu or fixed-total cases the engine
 * never reports.
 */
import type { FuReason } from 'riichi-score';

export interface FuRule {
  /** True when `fu` replaces the whole count instead of adding to it. */
  fixed: boolean;
  fu: number;
  /** Chinese label, also exported through `fuLabel`. */
  label: string;
  note: string;
  /** Present when the engine reports this fu in `fuEntries`. */
  reason?: FuReason;
  /** Japanese component name as used in fu tables. */
  term: string;
}

export interface FuSection {
  id: FuSectionId;
  label: string;
  rows: readonly FuRule[];
}

export type FuSectionId = 'base' | 'group' | 'pair' | 'wait' | 'win';

export const FU_SECTIONS: readonly FuSection[] = [
  {
    id: 'base',
    label: '基本符',
    rows: [
      {
        fixed: true,
        fu: 20,
        label: '副底',
        note: '门清与副露都从20符起算',
        reason: 'base',
        term: '副底',
      },
      {
        fixed: true,
        fu: 25,
        label: '七对子',
        note: '固定25符，不加自摸符，不进位',
        reason: 'chiitoitsu',
        term: '七対子',
      },
      {
        fixed: true,
        fu: 20,
        label: '平和自摸',
        note: '固定20符，不计2符自摸符',
        term: '平和ツモ',
      },
      {
        fixed: true,
        fu: 30,
        label: '食い平和形',
        note: '副露且无其他加符时按30符固定',
        term: '食い平和',
      },
    ],
  },
  {
    id: 'win',
    label: '和了加符',
    rows: [
      {
        fixed: false,
        fu: 10,
        label: '门前荣和',
        note: '副露荣和不加',
        reason: 'closed ron',
        term: '門前ロン',
      },
      {
        fixed: false,
        fu: 2,
        label: '自摸',
        note: '平和自摸不计',
        reason: 'tsumo',
        term: 'ツモ',
      },
    ],
  },
  {
    id: 'wait',
    label: '待ち',
    rows: [
      {
        fixed: false,
        fu: 2,
        label: '单骑待',
        note: '雀头待ち',
        reason: 'tanki wait',
        term: '単騎',
      },
      {
        fixed: false,
        fu: 2,
        label: '嵌张待',
        note: '中张待ち',
        reason: 'kanchan wait',
        term: '嵌張',
      },
      {
        fixed: false,
        fu: 2,
        label: '边张待',
        note: '12听3、89听7',
        reason: 'penchan wait',
        term: '辺張',
      },
      {
        fixed: false,
        fu: 0,
        label: '两面待',
        note: '平和的前提',
        term: '両面',
      },
      {
        fixed: false,
        fu: 0,
        label: '双碰待',
        note: '荣和补的刻子算明刻',
        term: '双碰',
      },
    ],
  },
  {
    id: 'pair',
    label: '雀頭',
    rows: [
      {
        fixed: false,
        fu: 2,
        label: '役牌雀头',
        note: '三元牌、场风、自风',
        reason: 'yakuhai pair',
        term: '雀頭(役牌)',
      },
      {
        fixed: false,
        fu: 4,
        label: '连风雀头',
        note: '场风与自风相同；雀魂取4符',
        reason: 'double wind pair',
        term: '雀頭(連風牌)',
      },
    ],
  },
  {
    id: 'group',
    label: '面子',
    rows: [
      {
        fixed: false,
        fu: 2,
        label: '中张明刻',
        note: '数牌2-8的明刻',
        reason: 'open triplet of simples',
        term: '中張明刻',
      },
      {
        fixed: false,
        fu: 4,
        label: '中张暗刻',
        note: '数牌2-8的暗刻',
        reason: 'closed triplet of simples',
        term: '中張暗刻',
      },
      {
        fixed: false,
        fu: 8,
        label: '中张明杠',
        note: '数牌2-8的明杠',
        reason: 'open kan of simples',
        term: '中張明槓',
      },
      {
        fixed: false,
        fu: 16,
        label: '中张暗杠',
        note: '数牌2-8的暗杠',
        reason: 'closed kan of simples',
        term: '中張暗槓',
      },
      {
        fixed: false,
        fu: 4,
        label: '幺九明刻',
        note: '1、9与字牌的明刻',
        reason: 'open triplet of terminals/honors',
        term: '幺九明刻',
      },
      {
        fixed: false,
        fu: 8,
        label: '幺九暗刻',
        note: '1、9与字牌的暗刻',
        reason: 'closed triplet of terminals/honors',
        term: '幺九暗刻',
      },
      {
        fixed: false,
        fu: 16,
        label: '幺九明杠',
        note: '1、9与字牌的明杠',
        reason: 'open kan of terminals/honors',
        term: '幺九明槓',
      },
      {
        fixed: false,
        fu: 32,
        label: '幺九暗杠',
        note: '1、9与字牌的暗杠',
        reason: 'closed kan of terminals/honors',
        term: '幺九暗槓',
      },
    ],
  },
];

/** Label for one engine fu entry, used by the calculator result. */
export function fuLabel(reason: FuReason): string {
  for (const section of FU_SECTIONS) {
    for (const rule of section.rows) {
      if (rule.reason === reason) {
        return rule.label;
      }
    }
  }
  throw new Error(`Missing fu label for ${reason}`);
}
