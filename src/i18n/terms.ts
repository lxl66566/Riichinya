/**
 * Localized names of the terms the UI shares with the scoring contract: seats,
 * melds, waits, fu components, limits and tiles. Values come from the domain
 * data (`FU_SECTIONS`, `YAKU_META`) where one exists.
 */
import type { FuReason, WaitType } from 'riichi-score';

import { FU_SECTIONS } from '../core/fu-table';
import type {
  Direction,
  LimitId,
  MeldKind,
  Tile,
  WinMethod,
} from '../core/types';
import { YAKU_META } from '../core/yaku-catalog';
import type { Locale } from './locale';

export type SeatRelation = 'kamicha' | 'opposite' | 'self' | 'shimocha';

interface LocaleText {
  ja: string;
  zh: string;
}

const SEATS: Record<Direction, LocaleText> = {
  east: { ja: '東', zh: '东' },
  north: { ja: '北', zh: '北' },
  south: { ja: '南', zh: '南' },
  west: { ja: '西', zh: '西' },
};

const MELDS: Record<MeldKind, LocaleText> = {
  ankan: { ja: '暗槓', zh: '暗杠' },
  chi: { ja: 'チー', zh: '吃' },
  daiminkan: { ja: '明槓', zh: '大明杠' },
  pon: { ja: 'ポン', zh: '碰' },
  shouminkan: { ja: '加槓', zh: '加杠' },
};

const METHODS: Record<WinMethod, LocaleText> = {
  ron: { ja: 'ロン', zh: '荣和' },
  tsumo: { ja: 'ツモ', zh: '自摸' },
};

const WAITS: Record<WaitType, LocaleText> = {
  kanchan: { ja: '嵌張', zh: '嵌张' },
  'kokushi-single': { ja: '国士', zh: '国士' },
  'kokushi-wide': { ja: '国士', zh: '国士' },
  penchan: { ja: '辺張', zh: '边张' },
  ryanmen: { ja: '両面', zh: '两面' },
  shanpon: { ja: '双碰', zh: '双碰' },
  tanki: { ja: '単騎', zh: '单骑' },
};

const LIMITS: Record<LimitId, LocaleText> = {
  baiman: { ja: '倍満', zh: '倍满' },
  'double-yakuman': { ja: 'ダブル役満', zh: '二倍役满' },
  haneman: { ja: '跳満', zh: '跳满' },
  mangan: { ja: '満貫', zh: '满贯' },
  'quadruple-yakuman': { ja: '四倍役満', zh: '四倍役满' },
  sanbaiman: { ja: '三倍満', zh: '三倍满' },
  'triple-yakuman': { ja: '三倍役満', zh: '三倍役满' },
  yakuman: { ja: '役満', zh: '役满' },
};

const RELATIONS: Record<SeatRelation, LocaleText> = {
  kamicha: { ja: '上家', zh: '上家' },
  opposite: { ja: '対面', zh: '对家' },
  self: { ja: '自摸', zh: '自摸' },
  shimocha: { ja: '下家', zh: '下家' },
};

const SUIT_NAMES: Record<'m' | 'p' | 's', LocaleText> = {
  m: { ja: '萬', zh: '万' },
  p: { ja: '筒', zh: '筒' },
  s: { ja: '索', zh: '索' },
};

const HONOR_NAMES: Record<string, LocaleText> = {
  '1z': { ja: '東', zh: '东风' },
  '2z': { ja: '南', zh: '南风' },
  '3z': { ja: '西', zh: '西风' },
  '4z': { ja: '北', zh: '北风' },
  '5z': { ja: '白', zh: '白板' },
  '6z': { ja: '發', zh: '发财' },
  '7z': { ja: '中', zh: '红中' },
};

const RANKS: Record<string, string> = {
  '1': '一',
  '2': '二',
  '3': '三',
  '4': '四',
  '5': '五',
  '6': '六',
  '7': '七',
  '8': '八',
  '9': '九',
};

export function fuLabel(reason: FuReason, locale: Locale): string {
  for (const section of FU_SECTIONS) {
    for (const rule of section.rows) {
      if (rule.reason === reason) {
        return locale === 'ja' ? rule.term : rule.label;
      }
    }
  }
  throw new Error(`Missing fu label for ${reason}`);
}

export function limitLabel(limit: LimitId, locale: Locale): string {
  return LIMITS[limit][locale];
}

export function meldLabel(kind: MeldKind, locale: Locale): string {
  return MELDS[kind][locale];
}

export function seatLabel(seat: Direction, locale: Locale): string {
  return SEATS[seat][locale];
}

export function seatRelationLabel(
  relation: SeatRelation,
  locale: Locale,
): string {
  return RELATIONS[relation][locale];
}

export function suitName(suit: 'm' | 'p' | 's', locale: Locale): string {
  return SUIT_NAMES[suit][locale];
}

/** Name of one tile, e.g. `三萬` or `发财`; red fives are called out. */
export function tileName(tile: Tile, locale: Locale): string {
  const honor = HONOR_NAMES[tile];
  if (honor !== undefined) {
    return honor[locale];
  }
  const suit = tile.at(-1);
  const rank = tile.slice(0, -1);
  if (suit !== 'm' && suit !== 'p' && suit !== 's') {
    return tile;
  }
  const red = rank === '0' ? '赤' : '';
  return `${red}${RANKS[rank === '0' ? '5' : rank] ?? rank}${SUIT_NAMES[suit][locale]}`;
}

export function waitLabel(wait: WaitType, locale: Locale): string {
  return WAITS[wait][locale];
}

export function winMethodLabel(method: WinMethod, locale: Locale): string {
  return METHODS[method][locale];
}

export function yakuName(name: keyof typeof YAKU_META, locale: Locale): string {
  const meta = YAKU_META[name];
  return locale === 'ja' ? meta.ja : meta.zh;
}
