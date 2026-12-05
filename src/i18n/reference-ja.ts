/**
 * Japanese copy of the frozen reference catalog. `src/core` keeps Chinese as the
 * source of truth, so the overlay is keyed by catalog ids (`FuSectionId`,
 * `FuReason`, `YakuName`) and by the zh label of the rows that carry no id; any
 * missing entry falls back to the zh copy.
 */
import type { FuReason, YakuName } from 'riichi-score';

import type { FuRule, FuSection } from '../core/fu-table';
import { type YakuRow, yakuMeta } from '../core/yaku-catalog';
import type { Locale } from './locale';

export interface ReferenceFuText {
  /** 内容 column of the 符 table. */
  label: string;
  /** 備考 column of the 符 table. */
  note: string;
}

export interface ReferenceYakuText {
  description: string;
  /** 複合 constraints of the 役一覧 row. */
  stacking: string;
}

const FU_SECTION_LABELS: Record<FuSection['id'], string> = {
  base: '基本符',
  group: '面子',
  pair: '雀頭',
  wait: '待ち',
  win: '和了加符',
};

const FU_RULE_TEXT: Record<FuReason, ReferenceFuText> = {
  base: { label: '基本符', note: '門前も副露も20符から数える' },
  chiitoitsu: {
    label: '七対子',
    note: '25符固定。ツモ符を足さず、切り上げもしない',
  },
  'closed kan of simples': {
    label: '中張牌の暗槓',
    note: '数牌2-8の暗槓',
  },
  'closed kan of terminals/honors': {
    label: '幺九牌の暗槓',
    note: '1・9と字牌の暗槓',
  },
  'closed ron': { label: '門前ロン', note: '副露のロンでは加符なし' },
  'closed triplet of simples': {
    label: '中張牌の暗刻',
    note: '数牌2-8の暗刻',
  },
  'closed triplet of terminals/honors': {
    label: '幺九牌の暗刻',
    note: '1・9と字牌の暗刻',
  },
  'double wind pair': {
    label: '連風牌の雀頭',
    note: '場風と自風が同じ。雀魂は4符',
  },
  'kanchan wait': { label: '嵌張待ち', note: '中張牌を待つ' },
  'open kan of simples': { label: '中張牌の明槓', note: '数牌2-8の明槓' },
  'open kan of terminals/honors': {
    label: '幺九牌の明槓',
    note: '1・9と字牌の明槓',
  },
  'open triplet of simples': {
    label: '中張牌の明刻',
    note: '数牌2-8の明刻',
  },
  'open triplet of terminals/honors': {
    label: '幺九牌の明刻',
    note: '1・9と字牌の明刻',
  },
  'penchan wait': { label: '辺張待ち', note: '12で3、89で7を待つ' },
  'tanki wait': { label: '単騎待ち', note: '雀頭待ち' },
  tsumo: { label: 'ツモ', note: '平和ツモでは数えない' },
  'yakuhai pair': { label: '役牌の雀頭', note: '三元牌・場風牌・自風牌' },
};

/** Rules without a `FuReason`; the zh label identifies them. */
const FIXED_FU_RULE_TEXT: Record<string, ReferenceFuText> = {
  两面待: { label: '両面待ち', note: '平和の条件' },
  双碰待: {
    label: 'シャンポン待ち',
    note: 'ロンで完成した刻子は明刻として数える',
  },
  平和自摸: { label: '平和ツモ', note: '20符固定。2符のツモ符は数えない' },
  食い平和形: {
    label: '食い平和',
    note: '副露のみで他の加符がなければ30符固定',
  },
};

/** `FU_NOTES` of the 点数表, keyed by their zh copy. */
const SCORE_NOTE_TEXT: Record<string, string> = {
  仅七対子: '七対子のみ',
  仅平和自摸: '平和ツモのみ',
};

const YAKU_TEXT: Record<YakuName, ReferenceYakuText> = {
  chankan: {
    description: '他家の加槓の牌を奪って和了する',
    stacking: '国士無双は暗槓でも槍槓できる。嶺上開花とは排他',
  },
  chanta: {
    description: '全ての面子と雀頭に幺九牌か字牌を含む',
    stacking: '純全帯幺九・混老頭に置き換わる。混一色と重なる',
  },
  chiihou: {
    description: '子が第一ツモで和了する',
    stacking: 'それ以前の鳴き（抜き北を含む）で消える',
  },
  chiitoitsu: {
    description: '対子を七組そろえる。25符固定',
    stacking: '門前限定で25符。二盃口とは高い方、平和とは排他',
  },
  chinitsu: {
    description: '手牌が数牌一種だけ',
    stacking: '混一色に置き換わる。二盃口・純全帯幺九・一気と重なる',
  },
  chinroutou: {
    description: '全て幺九牌の刻子',
    stacking: '四暗刻・四槓子と重なる',
  },
  chun: {
    description: '中の刻子・槓子。一副ごとに1飜',
    stacking: '一副ごとに1飜。役満の手では数えない',
  },
  'chuuren-poutou': {
    description: '門前の清一色1112345678999に任意の一枚',
    stacking: '門前限定。純正九蓮宝燈とは高い方',
  },
  daisangen: {
    description: '三元牌の刻子三副',
    stacking: '三元牌の役牌は数えない。責任払いあり',
  },
  daisuushii: {
    description: '風牌の刻子四副。ダブル役満',
    stacking: 'ダブル役満。責任払いあり。字一色・四暗刻と重なる',
  },
  'double-riichi': {
    description: '第一巡に誰も鳴いていない時に立直する',
    stacking: '門前限定。第一巡に鳴きがなく、立直に置き換わる',
  },
  haitei: {
    description: '最後の牌をツモって和了する',
    stacking: '嶺上開花とは排他。河底撈魚とは同時にならない',
  },
  haku: {
    description: '白の刻子・槓子。一副ごとに1飜',
    stacking: '一副ごとに1飜。役満の手では数えない',
  },
  hatsu: {
    description: '發の刻子・槓子。一副ごとに1飜',
    stacking: '一副ごとに1飜。役満の手では数えない',
  },
  honitsu: {
    description: '一種の数牌に字牌を加える',
    stacking: '清一色に置き換わる。混老頭・混全帯幺九と重なる',
  },
  honroutou: {
    description: '全て幺九牌と字牌',
    stacking: '必ず対々和か七対子と重なる。混全帯幺九とは排他',
  },
  houtei: {
    description: '最後の捨牌でロン和了する',
    stacking: '海底摸月とは排他。嶺上開花とは同時にならない',
  },
  iipeiko: {
    description: '同じ順子を二組。門前限定',
    stacking: '門前限定。二盃口に置き換わり、同じ手では一度だけ数える',
  },
  ippatsu: {
    description: '立直から一巡以内に和了する',
    stacking:
      '立直後一巡以内。その間の抜き北は一発を消し、自家の暗槓は消さない',
  },
  ittsuu: {
    description: '同色で123・456・789',
    stacking: '三色・平和・断幺と重なる。三麻では筒と索だけ',
  },
  junchan: {
    description: '全ての面子と雀頭に幺九牌を含む',
    stacking: '清一色・混一色と重なる。混全帯幺九とは排他',
  },
  'kokushi-musou': {
    description: '幺九牌13種を一枚ずつと、そのうち一種を対子',
    stacking: '門前限定。他の役とドラは数えない',
  },
  'menzen-tsumo': {
    description: '門前のままツモ和了する',
    stacking: '門前限定。全ての役と重なる',
  },
  pinfu: {
    description: '順子四組、役牌でない雀頭、両面待ち',
    stacking: '門前限定。ツモは20符固定',
  },
  riichi: {
    description: '門前で聴牌を宣言し、1000点を供託する',
    stacking: '門前限定。一発・裏ドラと重なる。ダブル立直に置き換わる',
  },
  'rinshan-kaihou': {
    description: '槓か抜き北の後、嶺上牌でツモ和了する',
    stacking: '海底・一発と重なる',
  },
  'round-wind': {
    description: '場風牌の刻子・槓子。一副ごとに1飜',
    stacking: '一副ごとに1飜。連風牌なら場風と自風で各1飜',
  },
  ryanpeikou: {
    description: '一盃口二組。門前限定',
    stacking: '門前限定。一盃口に置き換わり、七対子とは高い方',
  },
  ryuuiisou: {
    description: '二三四六八索と發だけ',
    stacking: '發を含めてよい。四暗刻と重なる',
  },
  sanankou: {
    description: '暗刻三つ',
    stacking:
      'ロンで完成した刻子は明刻として数え、暗刻が二つだけになることがある',
  },
  sankantsu: {
    description: '槓子三つ',
    stacking: '三麻でも2飜',
  },
  sanshoku: {
    description: '三色で同じ順子',
    stacking: '一気・平和・断幺と重なる。三麻では不可',
  },
  'sanshoku-doukou': {
    description: '三色で同じ刻子',
    stacking: '対々和・三暗刻と重なる。三麻では1と9だけ',
  },
  'seat-wind': {
    description: '自風牌の刻子・槓子。一副ごとに1飜',
    stacking: '一副ごとに1飜。連風牌なら場風と自風で各1飜',
  },
  shousangen: {
    description: '三元牌の刻子二副と三元牌の雀頭',
    stacking: '三元牌の刻子二副は役牌として数え、合計4飜以上',
  },
  shousuushii: {
    description: '風牌の刻子三副と風牌の雀頭',
    stacking: '風牌の役は数えない。字一色と重なる',
  },
  suuankou: {
    description: '暗刻四つ',
    stacking: '門前限定。シャンポンのロンは三暗刻に下がる',
  },
  suukantsu: {
    description: '槓子四つ',
    stacking: '門前の四暗槓単騎なら四暗刻と重なる',
  },
  tanyao: {
    description: '幺九牌も字牌も含まない',
    stacking: '喰い断あり。平和・三色・一気と重なる',
  },
  tenhou: {
    description: '親が配牌のまま和了する',
    stacking: '他の役満は重なり、通常役は数えない',
  },
  toitoi: {
    description: '刻子四つと雀頭',
    stacking: '混老頭・三暗刻・三槓子と重なる',
  },
  tsuuiisou: {
    description: '字牌だけ',
    stacking: '四暗刻・四槓子・大四喜と重なる',
  },
};

/** Variants the engine folds into a base yaku carry their own zh name. */
const VARIANT_YAKU_TEXT: Record<string, ReferenceYakuText> = {
  四暗刻单骑: {
    description: '四暗刻を単騎で和了する',
    stacking: 'ダブル役満。四槓子と重なる',
  },
  国士无双十三面: {
    description: '幺九牌13種を全て待つ',
    stacking: 'ダブル役満。振聴でも二倍で精算する',
  },
  流局满贯: {
    description:
      '流局時に捨牌が全て幺九牌か字牌で、誰にも鳴かれていなければ満貫',
    stacking: '流局精算。本場と供託は数えない',
  },
  纯正九莲宝灯: {
    description: '九面待ちの九蓮宝燈',
    stacking: 'ダブル役満。九面待ち',
  },
};

export function fuRuleText(rule: FuRule, locale: Locale): ReferenceFuText {
  const zh: ReferenceFuText = { label: rule.label, note: rule.note };
  if (locale === 'zh') {
    return zh;
  }
  return (
    (rule.reason === undefined
      ? FIXED_FU_RULE_TEXT[rule.label]
      : FU_RULE_TEXT[rule.reason]) ?? zh
  );
}

export function fuScoreNote(note: string, locale: Locale): string {
  return locale === 'ja' ? (SCORE_NOTE_TEXT[note] ?? note) : note;
}

export function fuSectionLabel(section: FuSection, locale: Locale): string {
  return locale === 'ja' ? FU_SECTION_LABELS[section.id] : section.label;
}

export function yakuText(row: YakuRow, locale: Locale): ReferenceYakuText {
  const meta = yakuMeta(row);
  const zh: ReferenceYakuText = {
    description: meta.description,
    stacking: row.stacking,
  };
  if (locale === 'zh') {
    return zh;
  }
  return ('key' in row ? YAKU_TEXT[row.key] : VARIANT_YAKU_TEXT[meta.zh]) ?? zh;
}
