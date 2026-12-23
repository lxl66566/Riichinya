/** Japanese text of every validation problem the calculator can report. */
import type {
  MessageFormatter,
  ValidationCode,
  ValidationParams,
} from '../core/validation-messages';

const SEATS: Record<string, string> = {
  east: '東',
  north: '北',
  south: '南',
  west: '西',
};

const MELDS: Record<string, string> = {
  ankan: '暗槓',
  chi: 'チー',
  daiminkan: '大明槓',
  pon: 'ポン',
  shouminkan: '加槓',
};

const RULES: Record<string, string> = {
  sanma: '三麻',
  yonma: '四麻',
};

const RULE_SWITCHES: Record<string, string> = {
  daisuushii: '大四喜ダブル役満',
  doubleWindPairFu: '連風牌雀頭の符',
  junseiChuuren: '純正九蓮宝燈ダブル役満',
  kansaiChiitoitsu: '関西七対子',
  kazoeYakuman: '数え役満',
  kiriageMangan: '切り上げ満貫',
  kokushi13Wait: '国士無双十三面ダブル役満',
  openPinfuMinimumFu: '副露平和の最低符',
  openTanyao: '食い断幺九',
  suuankouTanki: '四暗刻単騎ダブル役満',
};

function labeled(
  params: ValidationParams,
  key: string,
  labels: Record<string, string>,
): string {
  const value = text(params, key);
  return labels[value] ?? value;
}

function text(params: ValidationParams, key: string): string {
  return String(params[key] ?? '');
}

const seatOf = (params: ValidationParams, key: string): string =>
  labeled(params, key, SEATS);
const meldKind = (params: ValidationParams): string =>
  labeled(params, 'kind', MELDS);
const meldOf = (params: ValidationParams): string =>
  `${meldKind(params)} ${text(params, 'tiles')}`;
const rule = (params: ValidationParams): string =>
  labeled(params, 'rule', RULES);
const ruleSwitch = (params: ValidationParams): string =>
  labeled(params, 'name', RULE_SWITCHES);

export const VALIDATION_MESSAGES_JA: Record<ValidationCode, MessageFormatter> =
  {
    'ankan-has-called-tile': p => `暗槓に鳴牌した牌はありません：${meldOf(p)}`,
    'ankan-has-caller': p => `暗槓に鳴牌元はありません：${meldOf(p)}`,
    'called-tile-out-of-range': p =>
      `鳴牌した牌の位置 ${text(p, 'index')} は${meldKind(p)}の ${text(p, 'size')} 枚に含まれません`,
    'chankan-needs-ron': () => '槍槓はロン和了だけです',
    'chankan-winning-tile-held': p =>
      `槍槓の和了牌は相手の槓の 4 枚目なので、手牌に ${text(p, 'tile')} は持てません`,
    'chi-not-a-run': p => `${meldOf(p)} は順子ではありません`,
    'chi-wrong-caller': p =>
      `${meldOf(p)} は上家 ${seatOf(p, 'kamicha')} からだけです。現在は ${seatOf(p, 'from')} から`,
    'chiihou-invalid': () => '地和は子の第一巡ツモです',
    'dora-indicator-exceeds-kans': p =>
      `表ドラ表示牌が ${text(p, 'count')} 枚。基本 1 枚と自家の槓（三麻の抜き北）による ${text(p, 'expected')} 枚を超えています（他家の槓でも増えます）`,
    'dora-indicator-limit': p =>
      `表ドラ表示牌は ${text(p, 'max')} 枚までです。現在 ${text(p, 'count')} 枚`,
    'double-riichi-needs-riichi': () => 'ダブル立直は立直を含みます',
    'haitei-houtei-conflict': () => '海底摸月と河底撈魚は同時に成立しません',
    'haitei-needs-tsumo': () => '海底摸月はツモ和了だけです',
    'haitei-rinshan-conflict': () => '海底摸月と嶺上開花は同時に成立しません',
    'hand-size': p =>
      `和了には 14 枚必要です（槓は 3 枚として数えます）。現在 ${text(p, 'found')} 枚、副露 ${text(p, 'melds')} 組`,
    'honba-invalid': p => `本場は 0 以上です。現在 ${text(p, 'honba')}`,
    'houtei-chankan-conflict': () => '河底撈魚と槍槓は同時に成立しません',
    'houtei-needs-ron': () => '河底撈魚はロン和了だけです',
    'invalid-tile': p => `牌記譜 ${text(p, 'tile')} が不正です`,
    'ippatsu-needs-riichi': () => '一発には立直が必要です',
    'kita-needs-sanma': () => '抜き北は三麻だけです',
    'kita-range': p =>
      `抜き北は 0-${text(p, 'max')} 枚です。現在 ${text(p, 'kita')}`,
    'meld-from-self': p => `自分の捨牌は鳴けません：${meldOf(p)}`,
    'meld-needs-called-tile': p =>
      `${meldKind(p)}には鳴牌した牌の位置が必要です：${text(p, 'tiles')}`,
    'meld-needs-caller': p =>
      `${meldKind(p)}には鳴牌元が必要です：${text(p, 'tiles')}`,
    'meld-not-identical': p => `${meldOf(p)} は同じ牌ではありません`,
    'meld-seat-not-in-rule': p =>
      `${rule(p)}に ${seatOf(p, 'seat')} 家はありません：${meldOf(p)}`,
    'meld-size': p =>
      `${meldKind(p)}は ${text(p, 'expected')} 枚必要です。現在 ${text(p, 'found')} 枚`,
    'red-five-limit': p =>
      `${text(p, 'tile')} の赤牌が ${text(p, 'count')} 枚、存在するのは 1 枚です`,
    'riichi-needs-closed-hand': () => '立直には門前が必要です（暗槓を除く）',
    'riichi-stick-invalid': p => `供託は 0 以上です。現在 ${text(p, 'sticks')}`,
    'rinshan-needs-kan': () => '嶺上開花には槓か三麻の抜き北が必要です',
    'rinshan-needs-tsumo': () => '嶺上開花はツモ和了だけです',
    'ron-from-self': () => '自分の捨牌では和了できません',
    'ron-needs-discarder': () => 'ロンには放銃者が必要です',
    'round-wind-not-in-rule': p =>
      `${rule(p)}に ${seatOf(p, 'wind')} 場風はありません`,
    'rule-switch-not-allowed': p =>
      `ルールスイッチ ${ruleSwitch(p)} は ${text(p, 'allowed')} のいずれかです。現在 ${text(p, 'value')}`,
    'rule-switch-not-boolean': p =>
      `ルールスイッチ ${ruleSwitch(p)} は真偽値です。現在 ${text(p, 'value')}`,
    'sanma-has-no-chi': p => `三麻にチーはありません：${meldOf(p)}`,
    'seat-not-in-rule': p => `${rule(p)}に ${seatOf(p, 'seat')} 家はありません`,
    'tenhou-chiihou-conflict': () => '天和と地和は同時に成立しません',
    'tenhou-haitei-conflict': () =>
      '天和・地和は第一巡のツモです。海底摸月と同時には成立しません',
    'tenhou-invalid': () => '天和は親の第一巡ツモです',
    'tenhou-kita-conflict': () =>
      '天和・地和は第一巡のツモです。それ以前の抜き北はありません',
    'tenhou-meld-conflict': () =>
      '天和・地和は第一巡のツモです。それ以前の鳴牌（暗槓を含む）はありません',
    'tenhou-riichi-conflict': () => '天和・地和では立直できません',
    'tenhou-rinshan-conflict': () =>
      '天和・地和は第一巡のツモです。嶺上開花と同時には成立しません',
    'tile-copy-limit': p =>
      `${text(p, 'tile')} が ${text(p, 'count')} 枚、最大は 4 枚です`,
    'tile-not-in-rule': p => `${rule(p)}に ${text(p, 'tile')} はありません`,
    'tsumo-has-discarder': () => 'ツモに放銃者はありません',
    'ura-exceeds-dora': p =>
      `裏ドラ表示牌は表ドラ表示牌 ${text(p, 'max')} 枚以下です。現在 ${text(p, 'count')} 枚`,
    'ura-indicator-limit': p =>
      `裏ドラ表示牌は ${text(p, 'max')} 枚までです。現在 ${text(p, 'count')} 枚`,
    'ura-needs-riichi': () => '裏ドラは立直和了でのみ開きます',
  };

export type { ValidationParams };
