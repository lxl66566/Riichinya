/**
 * Validation problem contract and its message catalogs.
 *
 * `scoring.ts` reports a stable `code` plus the parameters a message needs.
 * The English text is kept for tests and logs; the calculator renders the
 * Chinese text, so both catalogs stay exhaustive by type.
 */

export interface HandValidationIssue {
  code: ValidationCode;
  /** English text, built from the same `params` as the Chinese catalog. */
  message: string;
  params?: ValidationParams;
}

/** Machine-readable ids of every problem `validateHandInput` can report. */
export type ValidationCode =
  | 'ankan-has-called-tile'
  | 'ankan-has-caller'
  | 'called-tile-out-of-range'
  | 'chankan-needs-ron'
  | 'chankan-winning-tile-held'
  | 'chi-not-a-run'
  | 'chi-wrong-caller'
  | 'chiihou-invalid'
  | 'dora-indicator-exceeds-kans'
  | 'dora-indicator-limit'
  | 'double-riichi-needs-riichi'
  | 'haitei-houtei-conflict'
  | 'haitei-needs-tsumo'
  | 'haitei-rinshan-conflict'
  | 'hand-size'
  | 'honba-invalid'
  | 'houtei-chankan-conflict'
  | 'houtei-needs-ron'
  | 'invalid-tile'
  | 'ippatsu-needs-riichi'
  | 'kita-needs-sanma'
  | 'kita-range'
  | 'meld-from-self'
  | 'meld-needs-called-tile'
  | 'meld-needs-caller'
  | 'meld-not-identical'
  | 'meld-seat-not-in-rule'
  | 'meld-size'
  | 'red-five-limit'
  | 'riichi-needs-closed-hand'
  | 'riichi-stick-invalid'
  | 'rinshan-needs-kan'
  | 'rinshan-needs-tsumo'
  | 'ron-from-self'
  | 'ron-needs-discarder'
  | 'round-wind-not-in-rule'
  | 'rule-switch-not-allowed'
  | 'rule-switch-not-boolean'
  | 'sanma-has-no-chi'
  | 'seat-not-in-rule'
  | 'tenhou-chiihou-conflict'
  | 'tenhou-haitei-conflict'
  | 'tenhou-invalid'
  | 'tenhou-kita-conflict'
  | 'tenhou-meld-conflict'
  | 'tenhou-riichi-conflict'
  | 'tenhou-rinshan-conflict'
  | 'tile-copy-limit'
  | 'tile-not-in-rule'
  | 'tsumo-has-discarder'
  | 'ura-exceeds-dora'
  | 'ura-indicator-limit'
  | 'ura-needs-riichi';

/** Readable parameters of one problem: counts, tile names, seats, meld labels. */
export type ValidationParams = Readonly<Record<string, number | string>>;

type MessageFormatter = (params: ValidationParams) => string;
export type { MessageFormatter };

/** Enum-ish params are rendered with their Chinese label when one is known. */
function labeled(
  params: ValidationParams,
  key: string,
  labels: Record<string, string>,
): string {
  const value = text(params, key);
  return labels[value] ?? value;
}

/** Params are a loose record by contract, so every read is stringified. */
function text(params: ValidationParams, key: string): string {
  return String(params[key] ?? '');
}

const SEAT_LABELS: Record<string, string> = {
  east: '东',
  north: '北',
  south: '南',
  west: '西',
};

const MELD_LABELS: Record<string, string> = {
  ankan: '暗杠',
  chi: '吃',
  daiminkan: '大明杠',
  pon: '碰',
  shouminkan: '加杠',
};

const RULE_LABELS: Record<string, string> = {
  sanma: '三麻',
  yonma: '四麻',
};

const RULE_SWITCH_LABELS: Record<string, string> = {
  daisuushii: '大四喜双倍役满',
  doubleWindPairFu: '连风牌雀头符数',
  junseiChuuren: '纯正九莲宝灯双倍役满',
  kansaiChiitoitsu: '关西七对子',
  kazoeYakuman: '数え役满',
  kiriageMangan: '切上满贯',
  kokushi13Wait: '国士无双十三面双倍役满',
  openPinfuMinimumFu: '副露平和最低符数',
  openTanyao: '副露断幺九',
  suuankouTanki: '四暗刻单骑双倍役满',
};

const seatOf = (params: ValidationParams, key: string): string =>
  labeled(params, key, SEAT_LABELS);
const seat = (params: ValidationParams): string => seatOf(params, 'seat');
const wind = (params: ValidationParams): string => seatOf(params, 'wind');
const meldKind = (params: ValidationParams): string =>
  labeled(params, 'kind', MELD_LABELS);
const meldOf = (params: ValidationParams): string =>
  `${meldKind(params)} ${text(params, 'tiles')}`;
const rule = (params: ValidationParams): string =>
  labeled(params, 'rule', RULE_LABELS);
const ruleSwitch = (params: ValidationParams): string =>
  labeled(params, 'name', RULE_SWITCH_LABELS);

/** Chinese text the calculator renders. */
export const VALIDATION_MESSAGES: Record<ValidationCode, MessageFormatter> = {
  'ankan-has-called-tile': p => `暗杠没有鸣牌张：${meldOf(p)}`,
  'ankan-has-caller': p => `暗杠不需要鸣牌来源：${meldOf(p)}`,
  'called-tile-out-of-range': p =>
    `鸣牌张位置 ${text(p, 'index')} 不在 ${meldKind(p)}的 ${text(p, 'size')} 张牌内`,
  'chankan-needs-ron': () => '抢杠只能荣和',
  'chankan-winning-tile-held': p =>
    `抢杠只能和对手杠的第 4 张，手牌不能持有 ${text(p, 'tile')}`,
  'chi-not-a-run': p => `${meldOf(p)} 不是顺子`,
  'chi-wrong-caller': p =>
    `${meldOf(p)} 只能吃上家 ${seatOf(p, 'kamicha')}，当前来自 ${seatOf(p, 'from')}`,
  'chiihou-invalid': () => '地和是闲家第一巡自摸',
  'dora-indicator-exceeds-kans': p =>
    `表宝牌指示牌 ${text(p, 'count')} 张，多于初始 1 张与自家杠（三麻拔北）的 ${text(p, 'expected')} 张；他家杠也会增加指示牌`,
  'dora-indicator-limit': p =>
    `表宝牌指示牌最多 ${text(p, 'max')} 张，当前 ${text(p, 'count')} 张`,
  'double-riichi-needs-riichi': () => '两立直包含立直',
  'haitei-houtei-conflict': () => '海底与河底不能同时成立',
  'haitei-needs-tsumo': () => '海底只能自摸',
  'haitei-rinshan-conflict': () => '海底与岭上不能同时成立',
  'hand-size': p =>
    `和了需要 14 张牌（杠按 3 张计），当前 ${text(p, 'found')} 张，副露 ${text(p, 'melds')} 组`,
  'honba-invalid': p => `本场数是非负整数，当前 ${text(p, 'honba')}`,
  'houtei-chankan-conflict': () => '河底与抢杠不能同时成立',
  'houtei-needs-ron': () => '河底只能荣和',
  'invalid-tile': p => `牌记谱 ${text(p, 'tile')} 无效`,
  'ippatsu-needs-riichi': () => '一发需要立直',
  'kita-needs-sanma': () => '只有三麻能拔北',
  'kita-range': p => `拔北数量为 0-${text(p, 'max')}，当前 ${text(p, 'kita')}`,
  'meld-from-self': p => `不能鸣自己的舍牌：${meldOf(p)}`,
  'meld-needs-called-tile': p =>
    `${meldKind(p)}需要鸣牌张的位置：${text(p, 'tiles')}`,
  'meld-needs-caller': p => `${meldKind(p)}需要鸣牌来源：${text(p, 'tiles')}`,
  'meld-not-identical': p => `${meldOf(p)} 不是相同的牌`,
  'meld-seat-not-in-rule': p => `${rule(p)}没有 ${seat(p)} 家：${meldOf(p)}`,
  'meld-size': p =>
    `${meldKind(p)}需要 ${text(p, 'expected')} 张牌，当前 ${text(p, 'found')} 张`,
  'red-five-limit': p =>
    `${text(p, 'tile')} 赤牌有 ${text(p, 'count')} 张，只有 1 张`,
  'riichi-needs-closed-hand': () => '立直需要门清手，暗杠不算副露',
  'riichi-stick-invalid': p => `供托数是非负整数，当前 ${text(p, 'sticks')}`,
  'rinshan-needs-kan': () => '岭上开花需要杠，或三麻的拔北',
  'rinshan-needs-tsumo': () => '岭上只能自摸',
  'ron-from-self': () => '不能荣和自己的舍牌',
  'ron-needs-discarder': () => '荣和需要指定放铳家',
  'round-wind-not-in-rule': p => `${rule(p)}没有 ${wind(p)} 场风`,
  'rule-switch-not-allowed': p =>
    `规则开关 ${ruleSwitch(p)} 只能取 ${text(p, 'allowed')}，当前 ${text(p, 'value')}`,
  'rule-switch-not-boolean': p =>
    `规则开关 ${ruleSwitch(p)} 应为布尔值，当前 ${text(p, 'value')}`,
  'sanma-has-no-chi': p => `三麻没有吃：${meldOf(p)}`,
  'seat-not-in-rule': p => `${rule(p)}没有 ${seat(p)} 家`,
  'tenhou-chiihou-conflict': () => '天和与地和不能同时成立',
  'tenhou-haitei-conflict': () => '天和与地和是第一张自摸牌，不能同时是海底',
  'tenhou-invalid': () => '天和是庄家第一巡自摸',
  'tenhou-kita-conflict': () => '天和与地和是第一巡自摸，之前不能拔北',
  'tenhou-meld-conflict': () =>
    '天和与地和是第一巡自摸，之前不能有任何鸣牌（含暗杠）',
  'tenhou-riichi-conflict': () => '天和与地和不能立直',
  'tenhou-rinshan-conflict': () => '天和与地和是第一张自摸牌，不是岭上牌',
  'tile-copy-limit': p =>
    `${text(p, 'tile')} 出现 ${text(p, 'count')} 张，最多 4 张`,
  'tile-not-in-rule': p => `${rule(p)}没有 ${text(p, 'tile')}`,
  'tsumo-has-discarder': () => '自摸没有放铳家',
  'ura-exceeds-dora': p =>
    `里宝牌指示牌最多与表宝牌的 ${text(p, 'max')} 张相同，当前 ${text(p, 'count')} 张`,
  'ura-indicator-limit': p =>
    `里宝牌指示牌最多 ${text(p, 'max')} 张，当前 ${text(p, 'count')} 张`,
  'ura-needs-riichi': () => '立直和了才翻里宝牌',
};

/** English text of the same problems, asserted by tests and written to logs. */
export const VALIDATION_MESSAGES_EN: Record<ValidationCode, MessageFormatter> =
  {
    'ankan-has-called-tile': p =>
      `An ankan has no called tile: ${meldOfEn(p)}.`,
    'ankan-has-caller': p => `An ankan is never called: ${meldOfEn(p)}.`,
    'called-tile-out-of-range': p =>
      `Called tile index ${text(p, 'index')} is outside a ${text(p, 'kind')} of ${text(p, 'size')} tiles.`,
    'chankan-needs-ron': () => 'Chankan is a ron win.',
    'chankan-winning-tile-held': p =>
      `Chankan wins on the fourth copy of the tile in the opponent's kan; the hand cannot hold ${text(p, 'tile')}.`,
    'chi-not-a-run': p => `${meldOfEn(p)} is not a sequence.`,
    'chi-wrong-caller': p =>
      `${meldOfEn(p)} can only chi from ${text(p, 'kamicha')}, called from ${text(p, 'from')}.`,
    'chiihou-invalid': () =>
      'Chiihou is a non-dealer winning on the first draw.',
    'dora-indicator-exceeds-kans': p =>
      `${text(p, 'count')} dora indicators exceed the ${text(p, 'expected')} from the initial flip plus your kans (and 抜き北 in sanma); other players' kans add indicators too.`,
    'dora-indicator-limit': p =>
      `${text(p, 'count')} dora indicators; a hand flips ${text(p, 'max')} at most.`,
    'double-riichi-needs-riichi': () =>
      'Double riichi includes a riichi declaration.',
    'haitei-houtei-conflict': () => 'Haitei and houtei are mutually exclusive.',
    'haitei-needs-tsumo': () => 'Haitei is a tsumo win.',
    'haitei-rinshan-conflict': () =>
      'Haitei and rinshan are mutually exclusive.',
    'hand-size': p =>
      `A winning hand has 14 tiles (a kan counts three), found ${text(p, 'found')} with ${text(p, 'melds')} melds.`,
    'honba-invalid': p =>
      `Honba is a non-negative count; found ${text(p, 'honba')}.`,
    'houtei-chankan-conflict': () =>
      'Houtei and chankan are mutually exclusive.',
    'houtei-needs-ron': () => 'Houtei is a ron win.',
    'invalid-tile': p => `Invalid tile: ${text(p, 'tile')}.`,
    'ippatsu-needs-riichi': () => 'Ippatsu needs a riichi declaration.',
    'kita-needs-sanma': () => 'Kita can only be declared in sanma.',
    'kita-range': p =>
      `Kita is a count of 0-${text(p, 'max')}; found ${text(p, 'kita')}.`,
    'meld-from-self': p =>
      `A player cannot call from their own discard: ${meldOfEn(p)}.`,
    'meld-needs-called-tile': p =>
      `A ${text(p, 'kind')} needs the index of the called tile: ${text(p, 'tiles')}.`,
    'meld-needs-caller': p =>
      `A ${text(p, 'kind')} needs the seat it was called from: ${text(p, 'tiles')}.`,
    'meld-not-identical': p =>
      `${meldOfEn(p)} is not a set of identical tiles.`,
    'meld-seat-not-in-rule': p =>
      `Seat ${text(p, 'seat')} does not exist in ${text(p, 'rule')}: ${meldOfEn(p)}.`,
    'meld-size': p =>
      `A ${text(p, 'kind')} is ${text(p, 'expected')} tiles; found ${text(p, 'found')}.`,
    'red-five-limit': p =>
      `${text(p, 'count')} red fives of ${text(p, 'tile')}; one exists.`,
    'riichi-needs-closed-hand': () =>
      'Riichi needs a closed hand; an ankan stays closed.',
    'riichi-stick-invalid': p =>
      `Riichi sticks are a non-negative count; found ${text(p, 'sticks')}.`,
    'rinshan-needs-kan': () =>
      'Rinshan needs a kan, or a 北 set aside in sanma.',
    'rinshan-needs-tsumo': () => 'Rinshan is a tsumo win.',
    'ron-from-self': () => 'A player cannot win on their own discard.',
    'ron-needs-discarder': () =>
      'A ron win needs the seat that discarded the winning tile.',
    'round-wind-not-in-rule': p =>
      `Round wind ${text(p, 'wind')} does not exist in ${text(p, 'rule')}.`,
    'rule-switch-not-allowed': p =>
      `Rule switch ${text(p, 'name')} is one of ${text(p, 'allowed')}; found ${text(p, 'value')}.`,
    'rule-switch-not-boolean': p =>
      `Rule switch ${text(p, 'name')} is a boolean; found ${text(p, 'value')}.`,
    'sanma-has-no-chi': p => `Sanma has no chi: ${meldOfEn(p)}.`,
    'seat-not-in-rule': p =>
      `Seat ${text(p, 'seat')} does not exist in ${text(p, 'rule')}.`,
    'tenhou-chiihou-conflict': () =>
      'Tenhou and chiihou are mutually exclusive.',
    'tenhou-haitei-conflict': () =>
      'Tenhou and chiihou win the first wall tile, never its last.',
    'tenhou-invalid': () => 'Tenhou is the dealer winning on the first draw.',
    'tenhou-kita-conflict': () =>
      'Tenhou and chiihou win on the first draw, before any 北 is set aside.',
    'tenhou-meld-conflict': () =>
      'Tenhou and chiihou win on the first draw, before any call (an ankan included).',
    'tenhou-riichi-conflict': () => 'Tenhou and chiihou cannot declare riichi.',
    'tenhou-rinshan-conflict': () =>
      'Tenhou and chiihou win the first wall tile, never a kan replacement.',
    'tile-copy-limit': p =>
      `${text(p, 'count')} copies of ${text(p, 'tile')}; only four exist.`,
    'tile-not-in-rule': p =>
      `${text(p, 'tile')} is not used in ${text(p, 'rule')}.`,
    'tsumo-has-discarder': () => 'A tsumo win has no discarder.',
    'ura-exceeds-dora': p =>
      `${text(p, 'count')} ura indicators; they sit beneath the ${text(p, 'max')} dora indicators.`,
    'ura-indicator-limit': p =>
      `${text(p, 'count')} ura indicators; a hand flips ${text(p, 'max')} at most.`,
    'ura-needs-riichi': () =>
      'Ura indicators are revealed only after a riichi win.',
  };

/** One reported problem, with the English message already built. */
export function createValidationIssue(
  code: ValidationCode,
  params?: ValidationParams,
): HandValidationIssue {
  return {
    code,
    message: VALIDATION_MESSAGES_EN[code](params ?? {}),
    params,
  };
}

/** English meld label: the raw kind id beside its formatted tiles. */
function meldOfEn(params: ValidationParams): string {
  return `${text(params, 'kind')} ${text(params, 'tiles')}`;
}
