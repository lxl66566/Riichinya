/**
 * Yaku metadata for the calculator result and the reference 役種表.
 *
 * `YAKU_META` is keyed by `YakuName` so a yaku missing from the catalog breaks
 * `tsc`. `YAKU_ROWS` is the single source of truth for han values, limits and
 * stacking constraints; rows without a `key` are variants the engine union
 * cannot distinguish (単騎/十三面/純正 waits, 流し満貫 settlement).
 */
import type { YakuName } from 'riichi-score';

import type { Tile } from './types';

/** Row for a yaku the engine reports; names come from `YAKU_META`. */
export interface EngineYakuRow extends YakuRowBase {
  key: YakuName;
}

/** Row for a variant the engine folds into its base yaku. */
export interface VariantYakuRow extends YakuRowBase {
  name: YakuMeta;
}

/** Hand drawn beside a 役一覧 row; groups read left to right, the pair last. */
export interface YakuExample {
  /** Faces in compact notation, one entry per group (`123m`, `555z`, `22z`). */
  groups: readonly string[];
  /** Winning tile outlined in the illustration. */
  winning?: Tile;
}

export type YakuGroup =
  | '1han'
  | '2han'
  | '3han'
  | '6han'
  | 'special'
  | 'yakuman';

export interface YakuMeta {
  /** One short memorization-oriented line in Chinese. */
  description: string;
  en: string;
  ja: string;
  zh: string;
}

export type YakuRow = EngineYakuRow | VariantYakuRow;

interface YakuRowBase {
  example: YakuExample;
  group: YakuGroup;
  /** Han when closed; null when the yaku cannot be declared closed. */
  hanClosed: null | number;
  hanOpen: null | number;
  /** 复合与上位替代 constraints, in Chinese. */
  stacking: string;
  yakumanMultiplier: 0 | 1 | 2;
}

/** Display order of the 役種表 groups. */
export const YAKU_GROUPS: readonly YakuGroup[] = [
  '1han',
  '2han',
  '3han',
  '6han',
  'yakuman',
  'special',
];

export const YAKU_GROUP_LABELS: Record<YakuGroup, string> = {
  '1han': '1翻',
  '2han': '2翻',
  '3han': '3翻',
  '6han': '6翻',
  special: '特殊',
  yakuman: '役满',
};

export const YAKU_META: Record<YakuName, YakuMeta> = {
  chankan: {
    description: '抢他家加杠的那张牌和了',
    en: 'Robbing a Kan',
    ja: '槍槓',
    zh: '抢杠',
  },
  chanta: {
    description: '每组面子和雀头都含幺九或字牌',
    en: 'Mixed Outside Hand',
    ja: '混全帯幺九',
    zh: '混全带幺九',
  },
  chiihou: {
    description: '闲家第一巡自摸',
    en: 'Earthly Hand',
    ja: '地和',
    zh: '地和',
  },
  chiitoitsu: {
    description: '七组对子，固定25符',
    en: 'Seven Pairs',
    ja: '七対子',
    zh: '七对子',
  },
  chinitsu: {
    description: '全手牌同一门数牌',
    en: 'Full Flush',
    ja: '清一色',
    zh: '清一色',
  },
  chinroutou: {
    description: '全为幺九数牌刻子',
    en: 'All Terminals',
    ja: '清老頭',
    zh: '清老头',
  },
  chun: {
    description: '中刻子或杠子，每副一番',
    en: 'Red Dragon',
    ja: '役牌(中)',
    zh: '役牌(中)',
  },
  'chuuren-poutou': {
    description: '门清一色1112345678999加任一张',
    en: 'Nine Gates',
    ja: '九蓮宝燈',
    zh: '九莲宝灯',
  },
  daisangen: {
    description: '三副三元刻子',
    en: 'Big Three Dragons',
    ja: '大三元',
    zh: '大三元',
  },
  daisuushii: {
    description: '四副风刻子，二倍役满',
    en: 'Big Four Winds',
    ja: '大四喜',
    zh: '大四喜',
  },
  'double-riichi': {
    description: '第一巡且无人鸣牌时立直',
    en: 'Double Riichi',
    ja: 'ダブル立直',
    zh: '两立直',
  },
  haitei: {
    description: '摸最后一张牌自摸',
    en: 'Under the Sea',
    ja: '海底摸月',
    zh: '海底摸月',
  },
  haku: {
    description: '白刻子或杠子，每副一番',
    en: 'White Dragon',
    ja: '役牌(白)',
    zh: '役牌(白)',
  },
  hatsu: {
    description: '发刻子或杠子，每副一番',
    en: 'Green Dragon',
    ja: '役牌(發)',
    zh: '役牌(发)',
  },
  honitsu: {
    description: '一门数牌加字牌',
    en: 'Half Flush',
    ja: '混一色',
    zh: '混一色',
  },
  honroutou: {
    description: '全为幺九与字牌',
    en: 'All Terminals and Honors',
    ja: '混老頭',
    zh: '混老头',
  },
  houtei: {
    description: '荣和最后一张舍牌',
    en: 'Under the River',
    ja: '河底撈魚',
    zh: '河底捞鱼',
  },
  iipeiko: {
    description: '同一顺子两组，门清限定',
    en: 'Pure Double Sequence',
    ja: '一盃口',
    zh: '一杯口',
  },
  ippatsu: {
    description: '立直后一巡内和了',
    en: 'One Shot',
    ja: '一発',
    zh: '一发',
  },
  ittsuu: {
    description: '同门123、456、789',
    en: 'Pure Straight',
    ja: '一気通貫',
    zh: '一气通贯',
  },
  junchan: {
    description: '每组面子和雀头都含幺九数牌',
    en: 'Pure Outside Hand',
    ja: '純全帯幺九',
    zh: '纯全带幺九',
  },
  'kokushi-musou': {
    description: '十三种幺九牌各一张加其中一张对子',
    en: 'Thirteen Orphans',
    ja: '国士無双',
    zh: '国士无双',
  },
  'menzen-tsumo': {
    description: '门清状态下自摸',
    en: 'Fully Concealed Self-Draw',
    ja: '門前清自摸和',
    zh: '门前清自摸和',
  },
  pinfu: {
    description: '四顺子、非役牌雀头、两面听',
    en: 'Pinfu',
    ja: '平和',
    zh: '平和',
  },
  riichi: {
    description: '门清听牌宣言，押1000点',
    en: 'Riichi',
    ja: '立直',
    zh: '立直',
  },
  'rinshan-kaihou': {
    description: '杠或拔北后岭上自摸',
    en: 'After a Kan',
    ja: '嶺上開花',
    zh: '岭上开花',
  },
  'round-wind': {
    description: '场风刻子或杠子，每副一番',
    en: 'Round Wind',
    ja: '場風牌',
    zh: '场风牌',
  },
  ryanpeikou: {
    description: '两组一杯口，门清限定',
    en: 'Twice Pure Double Sequence',
    ja: '二盃口',
    zh: '二杯口',
  },
  ryuuiisou: {
    description: '仅二三四六八索与发',
    en: 'All Green',
    ja: '緑一色',
    zh: '绿一色',
  },
  sanankou: {
    description: '三个暗刻',
    en: 'Three Concealed Triplets',
    ja: '三暗刻',
    zh: '三暗刻',
  },
  sankantsu: {
    description: '三个杠子',
    en: 'Three Quads',
    ja: '三槓子',
    zh: '三杠子',
  },
  sanshoku: {
    description: '三种花色同一顺子',
    en: 'Mixed Triple Sequence',
    ja: '三色同順',
    zh: '三色同顺',
  },
  'sanshoku-doukou': {
    description: '三种花色同一刻子',
    en: 'Triple Triplets',
    ja: '三色同刻',
    zh: '三色同刻',
  },
  'seat-wind': {
    description: '自风刻子或杠子，每副一番',
    en: 'Seat Wind',
    ja: '自風牌',
    zh: '自风牌',
  },
  shousangen: {
    description: '两副三元刻子加三元雀头',
    en: 'Little Three Dragons',
    ja: '小三元',
    zh: '小三元',
  },
  shousuushii: {
    description: '三副风刻子加风雀头',
    en: 'Little Four Winds',
    ja: '小四喜',
    zh: '小四喜',
  },
  suuankou: {
    description: '四个暗刻',
    en: 'Four Concealed Triplets',
    ja: '四暗刻',
    zh: '四暗刻',
  },
  suukantsu: {
    description: '四个杠子',
    en: 'Four Quads',
    ja: '四槓子',
    zh: '四杠子',
  },
  tanyao: {
    description: '全手牌无幺九与字牌',
    en: 'All Simples',
    ja: '断幺九',
    zh: '断幺九',
  },
  tenhou: {
    description: '庄家配牌即和了',
    en: 'Heavenly Hand',
    ja: '天和',
    zh: '天和',
  },
  toitoi: {
    description: '四刻子加雀头',
    en: 'All Triplets',
    ja: '対々和',
    zh: '对对和',
  },
  tsuuiisou: {
    description: '全为字牌',
    en: 'All Honors',
    ja: '字一色',
    zh: '字一色',
  },
};

const NAGASHI_MANGAN: YakuMeta = {
  description: '流局时舍牌全为幺九字牌且未被鸣牌，按满贯结算',
  en: 'Nagashi Mangan',
  ja: '流し満貫',
  zh: '流局满贯',
};

const SUUANKOU_TANKI: YakuMeta = {
  description: '四暗刻的单骑和了',
  en: 'Four Concealed Triplets, Single Wait',
  ja: '四暗刻単騎',
  zh: '四暗刻单骑',
};

const KOKUSHI_13_WAIT: YakuMeta = {
  description: '听十三种幺九牌',
  en: 'Thirteen-Sided Thirteen Orphans',
  ja: '国士無双十三面',
  zh: '国士无双十三面',
};

const CHUUREN_PURE: YakuMeta = {
  description: '九面听的九莲宝灯',
  en: 'Pure Nine Gates',
  ja: '純正九蓮宝燈',
  zh: '纯正九莲宝灯',
};

export const YAKU_ROWS: readonly YakuRow[] = [
  {
    example: {
      groups: ['123m', '456m', '789m', '123p', '88s'],
      winning: '8s',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: null,
    key: 'riichi',
    stacking: '门清限定；与一发、里宝牌叠加，被两立直替代',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['234m', '345m', '456p', '678p', '99s'],
      winning: '6p',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: null,
    key: 'ippatsu',
    stacking: '立直后一巡内；其间拔北取消，自家暗杠不取消',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '345m', '567p', '789s', '99p'],
      winning: '7s',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: null,
    key: 'menzen-tsumo',
    stacking: '门清限定；与所有役种叠加',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['234m', '567m', '345p', '678s', '55s'],
      winning: '5p',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: null,
    key: 'pinfu',
    stacking: '门清限定；自摸固定20符',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['234m', '567m', '345p', '678s', '55s'],
      winning: '5p',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: 1,
    key: 'tanyao',
    stacking: '食断有；与平和、三色、一气叠加',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['112233m', '456p', '789s', '55p'],
      winning: '3m',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: null,
    key: 'iipeiko',
    stacking: '门清限定；被二杯口替代，同一手只计一次',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '456p', '789s', '555z', '33z'],
      winning: '5z',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: 1,
    key: 'haku',
    stacking: '每副一番；役满手内不计',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '456p', '789s', '666z', '33z'],
      winning: '6z',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: 1,
    key: 'hatsu',
    stacking: '每副一番；役满手内不计',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '456p', '789s', '777z', '33z'],
      winning: '7z',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: 1,
    key: 'chun',
    stacking: '每副一番；役满手内不计',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '456p', '789s', '111z', '55p'],
      winning: '1z',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: 1,
    key: 'round-wind',
    stacking: '每副一番；连风时场风自风各计一番',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '456p', '789s', '222z', '55p'],
      winning: '2z',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: 1,
    key: 'seat-wind',
    stacking: '每副一番；连风时场风自风各计一番',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '456m', '789m', '555p', '66s'],
      winning: '5p',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: 1,
    key: 'rinshan-kaihou',
    stacking: '与海底、一发叠加',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '456m', '789m', '999s', '11z'],
      winning: '9s',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: 1,
    key: 'chankan',
    stacking: '国士无双可抢暗杠；与岭上互斥',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '456m', '789m', '345p', '22s'],
      winning: '2s',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: 1,
    key: 'haitei',
    stacking: '与岭上互斥；不可与河底同时',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['234p', '567p', '345s', '678m', '11z'],
      winning: '8m',
    },
    group: '1han',
    hanClosed: 1,
    hanOpen: 1,
    key: 'houtei',
    stacking: '与海底互斥；不可与岭上同时',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '456m', '789m', '123p', '88s'],
      winning: '8s',
    },
    group: '2han',
    hanClosed: 2,
    hanOpen: null,
    key: 'double-riichi',
    stacking: '门清限定；第一巡无鸣牌，替代立直',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '123p', '123s', '456m', '55p'],
      winning: '3s',
    },
    group: '2han',
    hanClosed: 2,
    hanOpen: 1,
    key: 'sanshoku',
    stacking: '与一气、平和、断幺叠加；三麻不可',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123s', '456s', '789s', '234m', '55m'],
      winning: '9s',
    },
    group: '2han',
    hanClosed: 2,
    hanOpen: 1,
    key: 'ittsuu',
    stacking: '与三色、平和、断幺叠加；三麻仅筒索',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '789p', '111s', '999s', '11z'],
      winning: '1z',
    },
    group: '2han',
    hanClosed: 2,
    hanOpen: 1,
    key: 'chanta',
    stacking: '被纯全带、混老头替代；与混一色叠加',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['11m', '22m', '33p', '44p', '55s', '66s', '77z'],
      winning: '7z',
    },
    group: '2han',
    hanClosed: 2,
    hanOpen: null,
    key: 'chiitoitsu',
    stacking: '门清限定，25符；与二杯口取高，与平和互斥',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['111m', '333p', '555s', '777z', '22z'],
      winning: '7z',
    },
    group: '2han',
    hanClosed: 2,
    hanOpen: 2,
    key: 'toitoi',
    stacking: '与混老头、三暗刻、三杠子叠加',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['111m', '333p', '555s', '678m', '22z'],
      winning: '7m',
    },
    group: '2han',
    hanClosed: 2,
    hanOpen: 2,
    key: 'sanankou',
    stacking: '荣和补的刻子算明刻，可能只剩两暗刻',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['1111m', '3333p', '5555s', '777z', '22z'],
      winning: '7z',
    },
    group: '2han',
    hanClosed: 2,
    hanOpen: 2,
    key: 'sankantsu',
    stacking: '三麻同为2翻',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['111m', '111p', '111s', '456m', '55p'],
      winning: '1m',
    },
    group: '2han',
    hanClosed: 2,
    hanOpen: 2,
    key: 'sanshoku-doukou',
    stacking: '与对对和、三暗刻叠加；三麻仅1、9',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['11m', '99m', '11p', '99p', '11s', '99s', '11z'],
      winning: '1z',
    },
    group: '2han',
    hanClosed: 2,
    hanOpen: 2,
    key: 'honroutou',
    stacking: '必与对对和或七对子复合；与混全带互斥',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['555z', '666z', '123m', '789p', '77z'],
      winning: '7z',
    },
    group: '2han',
    hanClosed: 2,
    hanOpen: 2,
    key: 'shousangen',
    stacking: '两副三元刻子计役牌，合计至少4翻',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '234m', '456m', '789m', '11z'],
      winning: '9m',
    },
    group: '3han',
    hanClosed: 3,
    hanOpen: 2,
    key: 'honitsu',
    stacking: '被清一色替代；与混老头、混全带叠加',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '789m', '111p', '999p', '11s'],
      winning: '1s',
    },
    group: '3han',
    hanClosed: 3,
    hanOpen: 2,
    key: 'junchan',
    stacking: '与清一色、混一色叠加；与混全带互斥',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['112233m', '445566p', '77s'],
      winning: '3m',
    },
    group: '3han',
    hanClosed: 3,
    hanOpen: null,
    key: 'ryanpeikou',
    stacking: '门清限定；替代一杯口，与七对子取高',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['123m', '234m', '456m', '789m', '55m'],
      winning: '5m',
    },
    group: '6han',
    hanClosed: 6,
    hanOpen: 5,
    key: 'chinitsu',
    stacking: '替代混一色；与二杯口、纯全带、一气叠加',
    yakumanMultiplier: 0,
  },
  {
    example: {
      groups: ['19m', '19p', '19s', '1234567z', '7z'],
      winning: '1m',
    },
    group: 'yakuman',
    hanClosed: 13,
    hanOpen: null,
    key: 'kokushi-musou',
    stacking: '门清限定；其余役种与宝牌不计',
    yakumanMultiplier: 1,
  },
  {
    example: {
      groups: ['19m', '19p', '19s', '1234567z'],
    },
    group: 'yakuman',
    hanClosed: 26,
    hanOpen: null,
    name: KOKUSHI_13_WAIT,
    stacking: '二倍役满；振听时仍按二倍结算',
    yakumanMultiplier: 2,
  },
  {
    example: {
      groups: ['111m', '333p', '555s', '777z', '22z'],
      winning: '7z',
    },
    group: 'yakuman',
    hanClosed: 13,
    hanOpen: null,
    key: 'suuankou',
    stacking: '门清限定；双碰荣和降为三暗刻',
    yakumanMultiplier: 1,
  },
  {
    example: {
      groups: ['222m', '444p', '666s', '555z', '11z'],
      winning: '1z',
    },
    group: 'yakuman',
    hanClosed: 26,
    hanOpen: null,
    name: SUUANKOU_TANKI,
    stacking: '二倍役满；与四杠子叠加',
    yakumanMultiplier: 2,
  },
  {
    example: {
      groups: ['555z', '666z', '777z', '123m', '99p'],
      winning: '7z',
    },
    group: 'yakuman',
    hanClosed: 13,
    hanOpen: 13,
    key: 'daisangen',
    stacking: '三元役牌不计；有包牌',
    yakumanMultiplier: 1,
  },
  {
    example: {
      groups: ['111z', '222z', '555z', '666z', '77z'],
      winning: '5z',
    },
    group: 'yakuman',
    hanClosed: 13,
    hanOpen: 13,
    key: 'tsuuiisou',
    stacking: '与四暗刻、四杠子、大四喜叠加',
    yakumanMultiplier: 1,
  },
  {
    example: {
      groups: ['234s', '666s', '888s', '666z', '22s'],
      winning: '6z',
    },
    group: 'yakuman',
    hanClosed: 13,
    hanOpen: 13,
    key: 'ryuuiisou',
    stacking: '发可计入；与四暗刻叠加',
    yakumanMultiplier: 1,
  },
  {
    example: {
      groups: ['111m', '999m', '111p', '999p', '11s'],
      winning: '9p',
    },
    group: 'yakuman',
    hanClosed: 13,
    hanOpen: 13,
    key: 'chinroutou',
    stacking: '与四暗刻、四杠子叠加',
    yakumanMultiplier: 1,
  },
  {
    example: {
      groups: ['111z', '222z', '333z', '456m', '44z'],
      winning: '4z',
    },
    group: 'yakuman',
    hanClosed: 13,
    hanOpen: 13,
    key: 'shousuushii',
    stacking: '风牌役不计；与字一色叠加',
    yakumanMultiplier: 1,
  },
  {
    example: {
      groups: ['111z', '222z', '333z', '444z', '55m'],
      winning: '4z',
    },
    group: 'yakuman',
    hanClosed: 26,
    hanOpen: 26,
    key: 'daisuushii',
    stacking: '二倍役满；有包牌；与字一色、四暗刻叠加',
    yakumanMultiplier: 2,
  },
  {
    example: {
      groups: ['1111m', '3333p', '5555s', '7777z', '22z'],
      winning: '2z',
    },
    group: 'yakuman',
    hanClosed: 13,
    hanOpen: 13,
    key: 'suukantsu',
    stacking: '门清四暗杠单骑可与四暗刻叠加',
    yakumanMultiplier: 1,
  },
  {
    example: {
      groups: ['111m', '22m', '345m', '678m', '999m'],
      winning: '6m',
    },
    group: 'yakuman',
    hanClosed: 13,
    hanOpen: null,
    key: 'chuuren-poutou',
    stacking: '门清限定；与纯正九莲取高',
    yakumanMultiplier: 1,
  },
  {
    example: {
      groups: ['111m', '234m', '678m', '999m', '55m'],
      winning: '5m',
    },
    group: 'yakuman',
    hanClosed: 26,
    hanOpen: null,
    name: CHUUREN_PURE,
    stacking: '二倍役满；九面听',
    yakumanMultiplier: 2,
  },
  {
    example: {
      groups: ['234m', '456p', '678s', '234s', '11z'],
      winning: '4p',
    },
    group: 'yakuman',
    hanClosed: 13,
    hanOpen: null,
    key: 'tenhou',
    stacking: '庄家配牌和了；其余役满可叠加，普通役不计',
    yakumanMultiplier: 1,
  },
  {
    example: {
      groups: ['345m', '678p', '234s', '789s', '22z'],
      winning: '5m',
    },
    group: 'yakuman',
    hanClosed: 13,
    hanOpen: null,
    key: 'chiihou',
    stacking: '闲家第一巡自摸；之前任何鸣牌含拔北取消',
    yakumanMultiplier: 1,
  },
  {
    example: { groups: ['19m', '19p', '19s', '1234567z'] },
    group: 'special',
    hanClosed: null,
    hanOpen: null,
    name: NAGASHI_MANGAN,
    stacking: '流局结算，不计本场与供托',
    yakumanMultiplier: 0,
  },
];

/** Resolves the display names of a row, whether it carries a key or its own names. */
export function yakuMeta(row: YakuRow): YakuMeta {
  return 'name' in row ? row.name : YAKU_META[row.key];
}
