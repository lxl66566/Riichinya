/**
 * Message contract of the UI. `zh.ts` and `ja.ts` implement every member, so a
 * key missing in either language fails `tsc`. Interpolating entries are
 * functions rather than templates, which keeps their parameters typed.
 *
 * Terms the scoring contract shares (seats, melds, waits, fu, limits, tiles)
 * live in `terms.ts` instead.
 */
import type { RouteId } from '../app/router';
import type { LimitId } from '../core/types';
import { ja } from './ja';
import type { Locale } from './locale';
import { zh } from './zh';

export type DoraChipKey = 'aka' | 'dora' | 'kita' | 'ura';

export interface Messages {
  // --- dora indicators ---
  // --- apply to session dialog ---
  applyBlockDiscarderMissing: (seat: string) => string;
  applyBlockedTag: string;
  applyBlockNeedsDiscarder: string;
  applyBlockPlayerCount: (found: number, expected: number) => string;
  applyBlockPotShort: (need: number, pot: number) => string;

  applyBlockRuleMismatch: (sessionRule: string, handRule: string) => string;
  applyBlockSelectSession: string;

  applyBlockWinnerIsDiscarder: string;
  applyBlockWinnerMissing: (seat: string) => string;
  applyDiscarder: (seat: string, name: string) => string;
  applyDiscarderMissing: string;
  applyNoDiscarder: string;
  applyNoSessionsAfter: string;
  applyNoSessionsBefore: string;
  applyNoSessionsLink: string;
  applyPot: (before: string) => string;
  applyPotAfter: (before: string, after: string) => string;
  applyRecorded: (name: string) => string;
  applySelectSession: string;
  applySessionField: string;
  applyTitle: string;
  applyWinnerField: string;
  appTitle: string;
  // --- hand input ---
  bestReading: (active: number, total: number) => string;
  calcSubtitle: string;
  // --- calculator page ---
  calcTitle: string;
  cancel: string;
  /** 清空/删除 style verbs used by more than one card. */
  clear: string;
  close: string;
  // --- result ---
  copyDora: string;
  copyFu: (fu: number, raw: number) => string;
  copyNoYaku: string;
  copyReceipt: (total: number) => string;
  copyYaku: string;
  // --- situation ---
  discarder: string;
  doraChip: (key: DoraChipKey) => string;
  doraChipAria: (key: DoraChipKey, count: number) => string;
  doraPanelNote: string;
  doraPanelTitle: string;
  doraRow: (slot: 'dora' | 'ura') => string;
  doraRowAdd: (row: string) => string;
  doraRowChange: (row: string) => string;
  doraRowRemove: string;
  doraSummary: (visible: number, ura: number, aka: number) => string;
  fuBreakdownTitle: string;
  fuColumn: string;
  fuHan: (fu: number, han: number) => string;
  fuItemColumn: string;

  fuNoteChiitoitsu: string;
  fuNoteOpenPinfu: string;
  fuNotePinfuTsumo: string;
  fuTotal: string;
  hand: string;
  handActionsMarkWinning: string;

  handActionsRed: string;
  handActionsRemove: string;
  handClearWinning: string;
  handInputRegion: string;
  handMeldHintLimit: string;
  handMeldHintSanmaNoChi: string;
  handPair: string;
  handRemaining: (count: number) => string;
  handSelection: (count: number) => string;
  handShapeTitle: string;
  handTrayEmpty: string;
  handWinning: string;
  hintChankanRinshan: string;
  hintChiihouDealer: string;
  hintHaiteiHoutei: string;
  hintIppatsuTenhou: string;
  hintRiichiTenhou: string;
  hintTenhouDealer: string;
  hintTenhouHonba: string;
  honba: string;
  inputIssues: string;
  ippatsu: string;

  // --- keyboard help ---
  keyboardAppend: string;
  keyboardClear: string;
  keyboardFocus: string;
  keyboardFootnote: string;
  keyboardHelp: string;
  keyboardRed: string;
  keyboardRemoveLast: string;
  keyboardTitle: string;

  kita: string;
  limit: (limit: LimitId) => string;
  localeSwitchLabel: string;
  meldCalledFrom: string;
  meldChiFromKamicha: string;
  nav: (route: RouteId) => string;
  palette: string;
  palettePickCancel: string;
  palettePickLabel: (target: string) => string;
  paletteRedFive: (suit: string) => string;
  paymentAll: (amount: string) => string;
  paymentHonba: (honba: number, bonus: number) => string;
  paymentSticks: (sticks: number, bonus: number) => string;
  playerCount: (count: number) => string;
  pointUnit: string;
  problemAria: string;
  remove: string;
  resultApply: string;
  resultCopied: string;
  resultCopy: string;
  resultCopyFailed: string;
  resultEmptyHint: string;
  resultRegion: string;
  resultShareCount: (label: string, count: number) => string;
  resultShares: string;
  resultTitle: string;
  resultWithPot: (total: string) => string;
  riichi: string;
  riichiDouble: string;
  riichiNone: string;
  riichiSticks: string;
  roundWind: string;
  rule: string;
  ruleName: (rule: 'sanma' | 'yonma') => string;
  ruleSwitchBody: (rule: string) => string;
  ruleSwitchCancel: string;
  ruleSwitchConfirm: string;

  seatWind: string;
  shareDealer: string;
  shareDiscarder: string;
  shareEach: string;
  shareNonDealer: string;
  shortcutsButton: string;
  situationSpecial: string;
  situationTitle: string;
  situationYakuman: string;
  specialChankan: string;
  specialChiihou: string;
  specialHaitei: string;
  specialHoutei: string;
  specialRinshan: string;
  specialTenhou: string;
  stepperDecrease: string;
  stepperIncrease: string;
  waitLabel: string;
  warningAria: string;
  winGroup: string;
  winMethodGroup: string;
  yakuSectionTitle: string;
  yakuSummary: (yakuHan: number, han: number) => string;
}

/** Full message set of one language. */
export function messagesFor(locale: Locale): Messages {
  return locale === 'ja' ? ja : zh;
}
