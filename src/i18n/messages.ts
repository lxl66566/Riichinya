/**
 * Message contract of the UI. `zh.ts` and `ja.ts` implement every member, so a
 * key missing in either language fails `tsc`. Interpolating entries are
 * functions rather than templates, which keeps their parameters typed.
 *
 * Terms the scoring contract shares (seats, melds, waits, fu, limits, tiles)
 * live in `terms.ts` instead.
 */
import type { RouteId } from '../app/router';
import type { WindCycle } from '../core/rules';
import type { LimitId } from '../core/types';
import type { YakuGroup } from '../core/yaku-catalog';
import { ja } from './ja';
import type { Locale } from './locale';
import { zh } from './zh';

export type DoraChipKey = 'aka' | 'dora' | 'kita' | 'ura';

export interface Messages {
  // --- score board ---
  actionColumn: string;
  // --- dora indicators ---
  // --- apply to session dialog ---
  applyAddRiichi: (names: string) => string;
  applyBlockDiscarderMismatch: (first: string, other: string) => string;
  applyBlockDiscarderMissing: (seat: string) => string;
  applyBlockedTag: string;
  applyBlockHonba: (sessionHonba: number, handHonba: number) => string;
  applyBlockNeedsDiscarder: string;
  applyBlockPlayerCount: (found: number, expected: number) => string;
  applyBlockPotDeclarer: (need: number, pot: number) => string;
  applyBlockPotLeftover: (pot: number, sticks: number) => string;
  applyBlockPotShort: (need: number, pot: number) => string;
  applyBlockRonOnly: string;
  applyBlockRoundWind: (sessionWind: string, handWind: string) => string;

  applyBlockRuleMismatch: (sessionRule: string, handRule: string) => string;
  applyBlockSeatWind: (winnerSeat: string, handSeat: string) => string;

  applyBlockSelectSession: string;
  applyBlockStashSession: string;
  applyBlockWinnerDuplicate: (seat: string) => string;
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
  applyRecordedBatch: (name: string, count: number) => string;
  applyRecordedRiichi: (names: string) => string;
  applyRecordTogether: (count: number) => string;
  applySelectSession: string;
  applySessionField: string;
  applyStashAction: string;
  applyStashBadge: string;
  applyStashCancel: string;
  applyStashRemove: string;
  applyStashSection: string;
  applyTitle: string;
  applyWinnerField: string;
  appTitle: string;
  // --- hand input ---
  bestReading: (active: number, total: number) => string;
  boardWaiting: (current: number, total: number) => string;
  cancel: string;
  // --- reference page ---
  childShort: string;
  /** 清空/删除 style verbs used by more than one card. */
  clear: string;
  close: string;
  // --- result ---
  copyDora: string;
  copyFu: (fu: number, raw: number) => string;
  copyNoYaku: string;
  copyReceipt: (total: string) => string;
  copyYaku: string;
  // --- score correction dialog ---
  correctAdjustHint: (points: string) => string;
  // --- entry log ---
  /** Label of a stored adjustment entry, e.g. `修正 · 甲`. */
  correctionEntryLabel: (playerName: string) => string;
  correctPreviewHint: string;
  correctScoreAction: string;
  correctScoreHint: (points: string) => string;
  correctScoreTitle: (playerName: string) => string;
  // --- shared actions ---
  create: string;
  // --- session create dialog ---
  createSessionHint: string;
  currentScores: string;
  // --- data management ---
  /** Confirmation note that the file also carries the calculator draft. */
  dataDraftIncluded: string;
  dataDraftRestored: string;
  dataDraftSkipped: string;
  dataDroppedCount: (sessions: number) => string;
  dataDroppedDownload: string;
  dataDroppedDownloaded: string;
  dataDroppedRestore: string;
  dataDroppedRestoreBody: (sessions: number) => string;
  dataDroppedRestoreConfirm: string;
  dataDroppedRestored: (restored: number, kept: number) => string;
  dataDroppedRestoreTitle: string;
  dataDroppedTitle: string;
  dataDroppedUnreadable: string;
  dealerShort: string;
  // --- game page ---
  deleteEntryBody: (label: string, summary: string) => string;
  deleteEntryTitle: string;
  deleteSessionBody: (name: string) => string;
  deleteSessionTitle: string;
  // --- quick hand dialog ---
  directPointsMode: string;
  // --- situation ---
  discarder: string;
  doraChip: (key: DoraChipKey) => string;
  doraChipAria: (key: DoraChipKey, count: number) => string;
  doraPanelNote: string;
  doraPanelTitle: string;
  doraPickerHint: string;
  doraRow: (slot: 'dora' | 'ura') => string;
  doraRowAdd: (row: string) => string;
  doraRowChange: (row: string) => string;
  doraRowRemove: string;
  doraSummary: (visible: number, ura: number, aka: number) => string;
  edit: string;
  // --- manual entry dialog ---
  editEntryTitle: string;
  entryAdjustHint: string;
  entryBalanceRequired: (sum: string) => string;
  entryHandPotHint: (pot: string) => string;
  entryLiveSum: (sum: string) => string;
  entryModeField: string;
  entryNoteDefault: string;
  entryNoteField: string;
  entryNotePlaceholder: string;
  entryPointsInteger: (name: string) => string;
  entryRiichiSticksRequired: string;
  entrySumHint: string;
  entryTypeField: string;
  fillInField: (label: string) => string;
  fuBreakdownTitle: string;
  fuColumn: string;
  fuField: string;
  fuHan: (fu: number, han: number) => string;
  // --- hand entry details ---
  fuItemColumn: string;
  fullscreenEmptyMove: string;
  fullscreenEnter: string;
  fullscreenExitHint: string;
  fullscreenRotate: string;
  fullscreenTitle: string;
  fuNoteChiitoitsu: string;
  fuNoteOpenPinfu: string;
  fuNotePinfuTsumo: string;
  fuTotal: string;
  gameEmptyBody: string;
  gameEmptyTitle: string;
  gamePlayerMissing: string;
  hand: string;
  handActionsMarkWinning: string;
  handActionsRed: string;
  handActionsRemove: string;
  handClearWinning: string;
  handEditFixedHint: string;
  handInputRegion: string;
  handMeldHintLimit: string;
  handMeldHintSanmaNoChi: string;
  handMeldHintShape: (meld: string) => string;
  handPair: string;
  handProblemsToggle: (count: number) => string;
  handRemaining: (count: number) => string;

  handSelection: (count: number) => string;
  handShapeTitle: string;
  handTrayEmpty: string;
  handTrayHint: string;
  handWinning: string;
  hanField: string;
  // --- han unit ---
  /** Han unit of compact record labels and table columns: 翻 / 飜. */
  hanUnit: string;
  hintChankanHoutei: string;
  hintChankanRinshan: string;

  hintChiihouDealer: string;
  hintHaiteiHoutei: string;
  hintIppatsuTenhou: string;
  hintRiichiOpenHand: string;
  hintRiichiTenhou: string;
  hintTenhouDealer: string;
  hintTenhouKita: string;
  hintTenhouMeld: string;
  honba: string;
  honbaField: string;
  ippatsu: string;
  // --- keyboard help ---
  keyboardAppend: string;
  keyboardClear: string;
  keyboardFocus: string;
  keyboardFootnote: string;
  keyboardHelp: string;
  keyboardRed: string;
  keyboardRedo: string;
  keyboardRemoveLast: string;
  keyboardTitle: string;
  keyboardUndo: string;
  kindAdjust: string;
  kindDraw: string;
  kindHand: string;
  kindRiichi: string;
  kita: string;
  limit: (limit: LimitId) => string;
  localeSwitchLabel: string;
  logAria: string;
  logCount: (count: number) => string;
  logEmpty: string;
  logTitle: string;
  manualEntryTitle: string;
  meldCalledFrom: string;
  meldChiFromKamicha: string;
  methodField: string;
  mustBeInteger: (name: string) => string;

  nav: (route: RouteId) => string;
  // --- app shell ---
  navAria: string;
  newSession: string;
  newShort: string;
  newTotalField: string;
  palette: string;
  paletteBlockCopyLimit: string;
  paletteBlockHandLimit: string;
  paletteBlockRedFive: string;
  paletteBlockUnavailable: string;
  paletteRejected: (count: number) => string;
  paymentAll: (amount: string) => string;
  paymentHonba: (honba: number, bonus: string) => string;
  paymentOfField: (name: string) => string;
  paymentSticks: (sticks: number, bonus: string) => string;
  playerColumn: string;
  playerCount: (count: number) => string;
  playerDefaultName: (seat: number) => string;
  playerNameLabel: string;
  playerNamesDuplicate: string;
  playerNamesRequired: string;
  playerSeatLabel: (seat: number) => string;
  pointsColumn: string;
  pointUnit: string;
  potDeltaField: string;
  potDeltaIntegerRequired: string;
  problemAria: string;
  projectedColumn: string;
  quickDiscarderField: string;

  quickDrawAllNoten: string;
  quickDrawAllTenpai: string;
  /** Advance preview of the next hand: renchan/rotate, dealer, honba. */
  quickDrawNextHand: (advance: string, dealer: string, honba: number) => string;
  quickDrawPotHint: (pot: string) => string;
  quickDrawSplitHint: string;
  quickDrawTenpaiField: string;
  quickDrawTenpaiList: string;
  quickDrawTitle: string;
  quickFuRange: string;
  quickHandTitle: string;
  quickHanFuMode: string;
  quickHanRange: (max: number) => string;
  /** Honba counter of quick-hand records, zh keeps the Japanese 本場. */
  quickHonba: string;
  quickHonbaNegative: string;
  quickNeedsPlayers: (expected: number, found: number) => string;
  quickNoPayment: string;
  quickPaymentNegative: string;
  quickPotLeftover: (pot: number, sticks: number) => string;
  quickPotNotWhole: (pot: number) => string;
  quickPotShort: (need: number, pot: number) => string;
  quickPreviewLabel: string;
  quickTsumoChild: string;
  quickTsumoDealer: string;
  quickYakumanHint: string;
  rankColumn: string;
  rankLabel: (rank: number) => string;
  recordDrawButton: string;
  recordHandButton: string;
  /** Honba counter of calculator records, zh keeps 本场. */
  recordHonba: string;
  /** Wind suffix of calculator record rounds: 场 / 場. */
  recordRoundSuffix: string;
  redoAction: string;
  refColumnHan: string;
  refColumnName: string;

  refColumnPoints: string;
  refDealerGroup: string;
  refFuCountColumn: string;
  refFuNote: (fu: number, note: string) => string;
  refFuNoteColumn: string;
  refFuRuleColumn: string;
  refFuTotalHint: string;
  refKazoeNote: string;
  refKiriageNote: string;
  refManganNote: string;
  refPanelFu: string;
  refPanelSanma: string;

  refPanelScore: string;
  refPanelYaku: string;
  refRonHint: string;
  refSanmaNotes: readonly SanmaNote[];
  refSearchAria: string;
  refSearchClear: string;
  refSearchClearAria: string;
  refSearchPlaceholder: string;
  refSubnavAria: string;
  refTsumoAllHint: string;
  refTsumoSplitHint: string;
  refWindPairNote: string;
  refYakuClosed: string;
  /** Announcement of the filtered yaku count; the argument is the match count. */
  refYakuCount: (count: number) => string;
  refYakuEmpty: string;
  refYakuExample: string;

  refYakuMobileHint: string;
  refYakuOpen: string;
  refYakuStacking: string;
  remove: string;
  renameActionShort: string;
  renamePlayerTitle: string;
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
  returnDiffColumn: string;
  returnScoreField: string;
  returnScoreHint: string;
  returnScoreLabel: string;
  returnScoreRequired: string;
  riichi: string;
  riichiDeclarerAt: (index: number) => string;
  riichiDeclarers: string;
  riichiDeclarerUnset: string;
  riichiDouble: string;
  riichiNone: string;
  riichiSticks: string;
  riichiSticksField: string;
  roundField: string;
  roundNumberField: string;
  roundStateAdjust: string;
  roundStateHint: string;
  roundStateRenchan: string;
  roundStateRotate: string;
  roundStateSeats: string;
  roundStateTitle: string;
  roundWind: string;
  rule: string;
  ruleName: (rule: 'sanma' | 'yonma') => string;
  ruleSwitchBody: (rule: string) => string;
  ruleSwitchCancel: string;
  ruleSwitchConfirm: string;
  save: string;

  scoreIntegerRequired: string;
  scoreUnchanged: string;
  seatDragHandle: (name: string) => string;
  seatWind: string;
  sessionCountLabel: (count: number) => string;
  sessionDefaultName: (count: number) => string;
  sessionListLabel: string;
  sessionNameLabel: string;

  sessionNamePlaceholder: string;
  sessionNameRequired: string;
  sessionSearchAria: string;
  sessionSearchEmpty: string;
  sessionSearchPlaceholder: string;
  sessionSwitchLabel: (name: string) => string;
  // --- settings page ---
  settingsAboutText: string;
  settingsAboutTitle: string;
  settingsBackupContentAria: string;
  settingsBackupFileAria: string;
  settingsClearAll: string;
  settingsClearBody: (
    sessions: number,
    entries: number,
    rule: string,
  ) => string;
  settingsCleared: (sessions: number, entries: number) => string;
  settingsCounts: (sessions: number, entries: number) => string;

  settingsDangerHint: (rule: string) => string;
  settingsDataTitle: string;
  settingsExport: string;
  settingsExportCopied: string;
  settingsExportFailed: (reason: string) => string;
  settingsExportNoCopy: string;
  settingsFileReadFailed: (reason: string) => string;
  settingsImport: string;
  settingsImportConfirmTitle: string;
  settingsImported: (sessions: number, entries: number) => string;
  settingsImportHint: string;
  settingsReplaceBody: (
    currentSessions: number,
    currentEntries: number,
    newSessions: number,
    newEntries: number,
  ) => string;
  settingsReplaceImportButton: string;
  settingsRepoHint: string;
  settingsRuleHint: string;
  settingsRuleTitle: string;
  settingsValidateButton: string;
  settingsVersion: (build: string) => string;
  shareDealer: string;
  shareDealerDouble: string;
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
  startScoreField: string;

  startScoreLabel: string;
  startScoreRequired: string;
  stepperDecrease: string;
  stepperIncrease: string;
  /** Storage banner shown while a sessions or settings write was rejected. */
  storageWriteFailed: string;
  // --- session store errors ---
  storeDealerNotFound: string;
  storeDrawPotNonZero: string;
  storeDuplicateEntryId: string;
  storeDuplicateSessionId: string;
  storeEntryNotFound: string;
  storeHonbaInvalid: (count: number, max: number) => string;
  storeInvalidSession: (issues: string) => string;
  storeNonZeroSum: (sum: string) => string;
  storePlayerCount: (count: number, min: number, max: number) => string;
  storePlayerNotFound: string;
  storePlayerOrderInvalid: string;
  storePotLeftover: (amount: string, pot: string) => string;
  storePotUnderflow: (amount: string, pot: string) => string;
  storeRiichiEntryInvalid: string;
  storeRoundNumberInvalid: (count: number) => string;
  storeRoundWindInvalid: string;
  storeRulePlayerCount: (count: number, expected: number) => string;
  storeSessionNotFound: string;
  storeUncoveredPlayers: string;
  storeUnknownPlayers: string;
  storeWindCycleInvalid: string;
  // --- table settings dialog ---
  tableRuleSwitchBlocked: (count: number, expected: number) => string;
  tableSeatsHint: string;
  tableSeatsLabel: string;
  tableSettingsHint: string;
  /** Dialog title and accessible name of the session card's edit icon. */
  tableSettingsTitle: string;
  /** Points an unbalanced table creates or destroys; the argument is signed. */
  tableSettlementEditWarning: (drift: string) => string;
  tableSettlementWarning: (drift: string) => string;
  tableUmaCount: (count: number, expected: number) => string;
  // --- usage tutorial ---
  /** Caption under the tutorial image; the images are Chinese-only. */
  tutorialProgress: (active: number, total: number) => string;
  tutorialTitle: string;
  umaHint: string;
  umaIntegerRequired: string;
  umaLabel: string;
  umaThousandField: string;
  // --- entry log undo ---
  undoAction: string;
  /** Accessible name of the undo button, naming the entry it restores. */
  undoDeletedEntry: (label: string) => string;
  // --- update banner ---
  updateAvailable: string;
  updateReload: string;
  waitLabel: string;
  warningAria: string;
  /** Field label of the round-wind cycle picker in the round dialog. */
  windCycle: string;
  /** Name of one round-wind cycle option, e.g. 东风轮. */
  windCycleName: (cycle: WindCycle) => string;
  winGroup: string;
  /** Accessible label of the win-method segmented control: 和了方式 / 和了方法. */
  winMethodField: string;
  winMethodGroup: string;
  winnerField: string;
  yakuGroupLabel: (group: YakuGroup) => string;
  yakuSectionTitle: string;
  yakuSummary: (yakuHan: number, han: number) => string;
}

export interface SanmaNote {
  term: string;
  value: string;
}

/** Full message set of one language. */
export function messagesFor(locale: Locale): Messages {
  return locale === 'ja' ? ja : zh;
}
