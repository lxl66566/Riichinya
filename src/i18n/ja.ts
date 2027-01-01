import type { DoraChipKey, Messages } from './messages';

const DORA_CHIP: Record<DoraChipKey, string> = {
  aka: '赤',
  dora: '表',
  kita: '抜き北',
  ura: '裏',
};

/** Japanese copy of the app. */
export const ja: Messages = {
  // --- score board ---
  actionColumn: '操作',
  applyAddRiichi: names => `立直を補記：${names}`,
  applyBlockDiscarderMismatch: (first, other) =>
    `放銃者が一致しません：${first} と ${other}。`,
  applyBlockDiscarderMissing: seat => `放铳者 ${seat} はこの対局にいません。`,
  applyBlockedTag: ' · 記録不可',
  applyBlockHonba: (sessionHonba, handHonba) =>
    `対局の本場は ${String(sessionHonba)}、計算は ${String(handHonba)} です。`,
  applyBlockNeedsDiscarder: '先に放銃者を選んでください。',
  applyBlockPlayerCount: (found, expected) =>
    `この対局は ${String(found)} 人、${String(expected)} 人必要です。`,
  applyBlockPotDeclarer: (need, pot) =>
    `供託不足：${String(need)} 点が必要で、供託は ${String(pot)} 点です。供託棒の立直者を選択してください。`,
  applyBlockPotLeftover: (pot, sticks) =>
    `対局に ${String(pot)} 点の供託が残っていますが、計算機の供託は ${String(sticks)} です。和了では供託をすべて回収するため、先に計算機の供託を修正してください。`,
  applyBlockPotShort: (need, pot) =>
    `供託不足：${String(need)} 点が必要で、供託は ${String(pot)} 点です。供託が 1000 点単位でないため、立直を自動補記できません。`,
  applyBlockRonOnly: '複数和了の記録は栄和のみです。',
  applyBlockRoundWind: (sessionWind, handWind) =>
    `対局の場風は${sessionWind}、計算は${handWind}です。`,
  applyBlockRuleMismatch: (sessionRule, handRule) =>
    `この対局は${sessionRule}、計算は${handRule}です。`,

  applyBlockSeatWind: (winnerSeat, handSeat) =>
    `和了者の自風は${winnerSeat}、計算は${handSeat}です。`,
  applyBlockSelectSession: '対局を選択してください。',
  applyBlockStashSession:
    '仮保存した手と選択した対局が違います。同じ対局で一緒に記録してください。',
  applyBlockWinnerDuplicate: seat => `和了者が重複しています：${seat}。`,
  applyBlockWinnerIsDiscarder: '和了者と放銃者が同じです。',
  applyBlockWinnerMissing: seat => `和了者 ${seat} はこの対局にいません。`,
  applyDiscarder: (seat, name) => `放銃者：${seat} ${name}`,
  applyDiscarderMissing: '放銃者がこの対局にいません。',
  applyNoDiscarder: 'ツモのため放銃者はいません。',
  applyNoSessionsAfter: 'で新しい対局を作成してください。',
  applyNoSessionsBefore: '対局がまだありません。',
  applyNoSessionsLink: '対局記録',
  applyPot: before => `供託 ${before}`,
  applyPotAfter: (before, after) => `供託 ${before} → ${after}`,
  applyRecorded: name => `「${name}」に記録しました。`,
  applyRecordedBatch: (name, count) =>
    `「${name}」に記録しました（${String(count)} 人が和了）。`,
  applyRecordedRiichi: names => `対局に記録済みの立直：${names}`,
  applyRecordTogether: count => `一緒に記録（${String(count)} 人の和了）`,
  applySelectSession: '対局を選択',
  applySessionField: '対局',
  applyStashAction: 'この和了を仮保存',
  applyStashBadge: '複数和了を仮保存中',
  applyStashCancel: '仮保存を解除',
  applyStashRemove: '仮保存を削除',
  applyStashSection: '複数和了の仮保存',
  applyTitle: '対局に記録',
  applyWinnerField: '和了者',
  appTitle: 'Riichinya',
  bestReading: (active, total) => `高点法: ${String(active)}/${String(total)}`,
  boardWaiting: (current, total) =>
    `現在 ${String(current)}/${String(total)} 人です。ウマと予想は全員が揃ってから表示されます。`,
  cancel: 'キャンセル',
  // --- reference page ---
  childShort: '子',
  clear: 'クリア',
  close: '閉じる',
  copyDora: 'ドラ',
  copyFu: (fu, raw) => `符: ${String(fu)}符 (素 ${String(raw)}符)`,
  copyNoYaku: '役なし',
  copyReceipt: total => `受取 ${total}点`,
  copyYaku: '役',
  // --- score correction dialog ---
  correctAdjustHint: points => `${points} 点の調整です。`,
  // --- entry log ---
  correctionEntryLabel: playerName => `修正 · ${playerName}`,
  correctPreviewHint: '点数の変化がここに表示されます。',
  correctScoreAction: '点数修正',
  correctScoreHint: points =>
    `現在 ${points} 点です。変更は「修正」記録として保存されます。`,
  correctScoreTitle: playerName => `${playerName} の点数を修正`,
  // --- shared actions ---
  create: '作成',
  // --- session create dialog ---
  createSessionHint:
    'デフォルトの卓と数値は設定のデフォルトルールから来ます。ここで切り替えられ、点数は後からでも直せます。',
  currentScores: '現在の点数',
  // --- data management ---
  dataDraftIncluded:
    'バックアップには点数計算機の下書きが含まれています。確認後にあわせて復元します。',
  dataDraftRestored: '点数計算機の下書きを復元しました',
  dataDraftSkipped:
    'バックアップ内の点数計算機の下書きを解析できなかったためスキップしました',
  dataDroppedCount: sessions =>
    `隔離データに ${String(sessions)} 件の対局があります（読み込み時に破棄）。`,
  dataDroppedDownload: '隔離データをダウンロード',
  dataDroppedDownloaded: '隔離データをダウンロードしました',
  dataDroppedRestore: '隔離データを復元',
  dataDroppedRestoreBody: sessions =>
    `検証を通る ${String(sessions)} 件の対局を既存の対局に統合します。隔離データは最新の 1 件のみ保持され、続行すると現在のコピーは上書きされます。`,
  dataDroppedRestoreConfirm: '復元',
  dataDroppedRestored: (restored, kept) =>
    kept === 0
      ? `${String(restored)} 件の対局を復元しました`
      : `${String(restored)} 件の対局を復元しました。${String(kept)} 件は検証を通らないため隔離データに残ります`,
  dataDroppedRestoreTitle: '隔離データの復元',
  dataDroppedTitle: '隔離データ',
  dataDroppedUnreadable:
    '隔離データの内容を対局リストとして解析できないため、生データのダウンロードのみ可能です。',
  dealerShort: '親',
  // --- game page ---
  deleteEntryBody: (label, summary) =>
    `「${label}」を削除します？${summary} も取り消されます。`,

  deleteEntryTitle: '記録を削除',
  deleteSessionBody: name =>
    `「${name}」とその全記録を削除します？取り消せません。`,
  deleteSessionTitle: '対局を削除',
  // --- quick hand dialog ---
  directPointsMode: '点数直接入力',
  discarder: '放銃者',
  doraChip: key => DORA_CHIP[key],

  doraChipAria: (key, count) => `${DORA_CHIP[key]}ドラ ${String(count)} 枚`,
  doraPanelNote:
    '牌位置の「+」で表/裏ドラ表示牌を追加します。赤ドラと抜き北は入力から自動で数えます。',
  doraPanelTitle: 'ドラ表示牌',
  doraPickerHint:
    '選択後も開いたままなので、続けて選べます。完了したら閉じてください。',
  doraRow: slot => (slot === 'dora' ? '表' : '裏'),
  doraRowAdd: row => `${row}ドラ表示牌を追加`,
  doraRowChange: row => `${row}ドラ表示牌を変更`,
  doraRowRemove: '表示牌を削除',
  doraSummary: (visible, ura, aka) =>
    `表 ${String(visible)}/5 · 裏 ${String(ura)}/5 · 赤ドラ ${String(aka)}`,
  edit: '編集',
  // --- manual entry dialog ---
  editEntryTitle: '記録を編集',
  entryAdjustHint:
    '修正は一部のプレイヤーだけを変更でき、合計は 0 でなくても構いません。',
  entryBalanceRequired: sum =>
    `点数と供託の合計は 0 である必要があります。現在は ${sum} です`,
  entryHandPotHint: pot => `和了は現在の供託 ${pot} 点をすべて回収します。`,
  entryLiveSum: sum => ` 現在の合計 ${sum}。`,
  entryModeField: '入力方法',
  entryNoteDefault: '手動記録',
  entryNoteField: '説明',
  entryNotePlaceholder: '任意，例 東1局 ロン',
  entryPointsInteger: name => `${name} の点数は整数で入力してください`,
  entryRiichiSticksRequired: '立直棒の数は正の整数で入力してください',
  entrySumHint:
    '和了は現在の供託をすべて回収し、流局では供託を移動しません。点数と供託の合計は 0 である必要があります。',
  entryTypeField: '記録の種類',
  fillInField: label => `${label}を入力してください`,
  fuBreakdownTitle: '符内訳',
  fuColumn: '符',

  fuField: '符数',
  fuHan: (fu, han) => `${String(fu)}符 ${String(han)}飜`,
  // --- hand entry details ---
  fuItemColumn: '項目',
  fullscreenEmptyMove: '空席を移動',
  fullscreenEnter: '全画面',
  fullscreenExitHint: '空白をタップして全画面を終了',
  fullscreenRotate: '座席を回転',
  fullscreenTitle: '全画面スコア',
  fuNoteChiitoitsu: '七対子は 25 符固定で切り上げなし',
  fuNoteOpenPinfu: '食い平和形は 30 符固定',
  fuNotePinfuTsumo: '平和ツモは 20 符固定',
  fuTotal: '合計',
  gameEmptyBody:
    '卓を作ると、各局の和了・流局・点数修正がここに記録され、順位と最終点がリアルタイムで表示されます。',
  gameEmptyTitle: '対局がまだありません',
  gamePlayerMissing: 'プレイヤーが見つかりません',
  hand: '手牌',
  handActionsMarkWinning: '和了牌に指定',
  handActionsRed: '赤5を切り替え',
  handActionsRemove: '削除',
  handClearWinning: '和了牌の指定を解除',
  handEditFixedHint:
    '計算機の記録は和了者・放銃者・親家のみ修正できます。符翻・役・供託は変わりません。',
  handInputRegion: '手牌入力',
  handMeldHintLimit: '副露は 4 組まで',
  handMeldHintSanmaNoChi: '三麻にチーはありません',
  handMeldHintShape: meld => `選んだ牌では${meld}を作れません`,
  handPair: '雀頭',
  handProblemsToggle: count => `問題 ${String(count)} 件`,
  handRemaining: count => `残り ${String(count)} 枚`,
  handSelection: count => `${String(count)} 枚を選択中`,
  handShapeTitle: '牌型',
  handTrayEmpty: '下の牌選択かキーボードで入力します。',
  handTrayHint:
    'ドラッグで複数枚を選択し、吃・碰・槓や和了牌を指定できます。5を選ぶと赤5に切り替えられます。',
  handWinning: '和了牌',
  hanField: '翻数',
  hanUnit: '飜',
  hintChankanHoutei: '河底撈魚と槍槓は同時に成立しません',
  hintChankanRinshan: '槍槓と嶺上開花は同時に成立しません',
  hintChiihouDealer: '地和は子だけ',
  hintHaiteiHoutei: '海底摸月と河底撈魚は同時に成立しません',
  hintIppatsuTenhou: '天和・地和に一発はありません',
  hintRiichiOpenHand: '立直には門前が必要です',
  hintRiichiTenhou: '天和・地和に立直はありません',
  hintTenhouDealer: '天和は親だけ',
  hintTenhouKita: '天和・地和に抜き北はありません',
  hintTenhouMeld: '天和・地和に副露はありません',
  honba: '本場',
  honbaField: '本場数',
  ippatsu: '一発',
  keyboardAppend: '順に牌を追加、例 123m',
  keyboardClear: '手牌と副露をクリア',
  keyboardFocus: '牌選択のフォーカスを移動',

  keyboardFootnote:
    'ダイアログや入力欄にフォーカスがある間はキーを奪いません。モバイルではキーボード不要です。',
  keyboardHelp: 'このヘルプの開閉',
  keyboardRed: '赤5を追加',
  keyboardRedo: '元に戻した手牌編集をやり直す',
  keyboardRemoveLast: '最後の牌を削除',
  keyboardTitle: 'キーボードショートカット',
  keyboardUndo: '直前の手牌編集を元に戻す',
  kindAdjust: '修正',
  kindDraw: '流局',
  kindHand: '和了',
  kindRiichi: '立直',
  kita: '抜き北',
  limit: limit =>
    ({
      baiman: '倍満',
      'double-yakuman': 'ダブル役満',
      haneman: '跳満',
      mangan: '満貫',
      'quadruple-yakuman': '四倍役満',
      sanbaiman: '三倍満',
      'triple-yakuman': '三倍役満',
      yakuman: '役満',
    })[limit],
  localeSwitchLabel: '言語',
  logAria: '記録一覧',
  logCount: count => `全 ${String(count)} 件`,
  logEmpty:
    '記録がまだありません。「クイック和了」か「手動入力」で記録を始めます。',
  logTitle: '記録',
  manualEntryTitle: '手動入力',
  meldCalledFrom: '鳴牌元',
  meldChiFromKamicha: '上家（固定）',
  methodField: '方法',
  mustBeInteger: name => `${name}は整数で入力してください`,
  nav: route =>
    ({
      calculator: '点数計算',
      game: '対局記録',
      reference: '役と点数表',
      settings: '設定',
    })[route],
  // --- app shell ---
  navAria: 'メインナビゲーション',
  newSession: '対局を作成',

  newShort: '新規',
  newTotalField: '新しい合計点数',
  palette: '牌選択',
  paletteBlockCopyLimit: 'この牌は 4 枚使い切っています',
  paletteBlockHandLimit: '手牌が上限に達しています',
  paletteBlockRedFive: 'この赤5はすでに手牌にあります',
  paletteBlockUnavailable: 'この牌は選べません',
  paletteRejected: count => `上限のため ${String(count)} 枚を追加できません`,
  paymentAll: amount => `${amount}オール`,
  paymentHonba: (honba, bonus) => `本場${String(honba)} +${bonus}`,
  paymentOfField: name => `${name} の支払い`,
  paymentSticks: (sticks, bonus) => `供託${String(sticks)} +${bonus}`,
  playerColumn: 'プレイヤー',
  playerCount: count => `${String(count)} 人`,
  playerDefaultName: seat => `プレイヤー${String(seat)}`,
  playerNameLabel: 'プレイヤー名',
  playerNamesDuplicate: 'プレイヤー名は重複できません',
  playerNamesRequired: 'すべてのプレイヤー名を入力してください',
  playerSeatLabel: seat => `プレイヤー ${String(seat)}`,
  pointsColumn: '点数',
  pointUnit: '点',
  potDeltaField: '供託の増減',
  potDeltaIntegerRequired: '供託の増減は整数で入力してください',
  problemAria: '計算の問題',
  projectedColumn: '予想',
  quickDiscarderField: '放銃者',
  quickDrawAllNoten: '全員ノーテン',
  quickDrawAllTenpai: '全員聴牌',
  quickDrawNextHand: (advance, dealer, honba) =>
    `次局：${advance} · 親 ${dealer} · 本場 ${String(honba)}`,
  quickDrawPotHint: pot =>
    `流局では供託を動かさず、${pot} は次局の和了で回収されます。`,
  quickDrawSplitHint:
    '聴牌のプレイヤーを選択してください。ノーテンのプレイヤーが流局 3000 点を負担します。',
  quickDrawTenpaiField: '聴牌',
  quickDrawTenpaiList: '聴牌：',
  quickDrawTitle: 'クイック流局',
  quickFuRange: '符数は 20～110 の範囲で入力してください',
  quickHandTitle: 'クイック和了',
  quickHanFuMode: '翻・符早見',
  quickHanRange: max => `翻数は 1～${String(max)} の範囲で入力してください`,
  quickHonba: '本場',
  quickHonbaNegative: '本場数は 0 以上にしてください',
  quickNeedsPlayers: (expected, found) =>
    `翻・符早見には ${String(expected)} 名が必要ですが、現在の対局は ${String(found)} 名です`,
  quickNoPayment: '支払いを 1 つ以上入力してください',
  quickPaymentNegative: '支払いは負の数にできません',
  quickPotLeftover: (pot, sticks) =>
    `対局に ${String(pot)} 点の供託が残っています（入力は ${String(sticks)} 本）。和了では供託をすべて回収する必要があります`,
  quickPotNotWhole: pot =>
    `現在の供託は ${String(pot)} 点で 1000 点単位ではありません。先に供託の記録を修正してください`,
  quickPotShort: (need, pot) =>
    `供託不足：${String(need)} 点必要ですが、供託は ${String(pot)} 点です。先に対局で立直を記録してください`,
  quickPreviewLabel: '記録：',
  quickTsumoChild: '子ツモ',
  quickTsumoDealer: '親ツモ',
  quickYakumanHint:
    '13 飜から役満です（数え役満はシングル役満として精算します）。',
  rankColumn: '着',
  rankLabel: rank => `${String(rank)}着`,
  recordDrawButton: '流局を記録',
  recordHandButton: '和了を記録',
  recordHonba: '本場',
  recordRoundSuffix: '場',
  redoAction: 'やり直す',
  refColumnHan: '翻数',
  refColumnName: '名称',
  refColumnPoints: '点数',
  refDealerGroup: '親子',
  refFuCountColumn: '符数',
  refFuNote: (fu, note) => `* ${String(fu)}符：${note}`,
  refFuNoteColumn: '備考',
  refFuRuleColumn: '内容',
  refFuTotalHint:
    '合計は10符単位に切り上げ、支払いはそれぞれ100点単位に切り上げます。',
  refKazoeNote:
    '* 数え役満：13飜以上は役満として計算し、役満とは重複しません。',
  refKiriageNote: '* 切り上げ満貫は採用しません：30符4飜7700、60符3飜11600。',
  refManganNote: '* 4飜40符、3飜70符以上は満貫で打ち切り、表に反映済みです。',
  refPanelFu: '符',
  refPanelSanma: '三麻の違い',
  refPanelScore: '点数表',
  refPanelYaku: '役一覧',
  refRonHint: 'ロン：放銃者が全額を支払います',
  refSanmaNotes: [
    { term: '牌数', value: '108枚（2m-8mなし）' },
    { term: 'チー', value: 'なし' },
    { term: '抜き北', value: 'ドラとして数え、役にはならない' },
    { term: 'ツモ', value: '2家支払い（親2:子1）' },
    { term: '本場', value: 'ロン +200' },
    { term: '三槓子', value: '2翻' },
    { term: 'ダブル役満', value: '国士・四暗刻・大四喜・純正九蓮' },
  ],
  refSearchAria: '役を絞り込む',
  refSearchClear: 'クリア',
  refSearchClearAria: '絞り込みを解除',
  refSearchPlaceholder: '絞り込み：漢字・日本語・英語',
  refSubnavAria: 'リファレンスのセクション',
  refTsumoAllHint: 'ツモ：全員が支払います',
  refTsumoSplitHint: 'ツモ：子/親（親は2倍を支払います）',
  refWindPairNote: '* 連風牌（場風と自風が同じ）の雀頭は4符です。',
  refYakuClosed: '門前',
  refYakuCount: count => `該当する役は ${String(count)} 件`,
  refYakuEmpty: '該当する役はありません',
  refYakuExample: '手牌例',
  refYakuMobileHint: '数字は門前/副露の翻数です。0 は無役',
  refYakuOpen: '副露',
  refYakuStacking: '複合',
  remove: '削除',
  renameActionShort: '名前変更',
  renamePlayerTitle: 'プレイヤーの名前変更',
  resultApply: '対局に記録',
  resultCopied: '結果をコピーしました',
  resultCopy: '結果をコピー',
  resultCopyFailed:
    'コピーに失敗しました。クリップボードの権限を確認してください。',
  resultEmptyHint: '14 枚そろうと自動で計算します。',
  resultRegion: '計算結果',
  resultShareCount: (label, count) => `${label} ×${String(count)}`,
  resultShares: '支払内訳',
  resultTitle: '和了結果',
  resultWithPot: total => `供託込み合計 ${total}点`,
  returnDiffColumn: '返し差',
  returnScoreField: '返し',
  returnScoreHint:
    '精算の基準点。返し差 = 点数 − 返し、最終得失 = 返し差 + ウマ。通常は持ち点と同じで全員 0 から始まり、持ち点と変える場合はウマで釣り合わせないと精算の合計が 0 になりません。',
  returnScoreLabel: '返し',
  returnScoreRequired: '返しは正の整数で入力してください',
  riichi: '立直',
  riichiDeclarerAt: index => `立直者 ${String(index)}`,
  riichiDeclarers: '立直者',
  riichiDeclarerUnset: '未選択',
  riichiDouble: 'ダブル',
  riichiNone: 'なし',
  riichiSticks: '供託',
  riichiSticksField: '供託（立直棒）',
  roundField: '局（空欄可）',
  roundNumberField: '局数',
  roundStateAdjust: '局況を調整',
  roundStateHint:
    '局況の変更は今後の記録にのみ影響し、既存の記録はプレイヤー単位で残ります。',
  roundStateRenchan: '連荘',
  roundStateRotate: '輪荘',
  roundStateSeats: '座席',
  roundStateTitle: '局況',
  roundWind: '場風',
  rule: 'ルール',
  ruleName: rule => (rule === 'sanma' ? '三麻' : '四麻'),
  ruleSwitchBody: rule =>
    `${rule}に切り替えると、手牌・副露・ドラ表示牌をクリアします。`,
  ruleSwitchCancel: 'キャンセル',
  ruleSwitchConfirm: '切り替え',
  save: '保存',
  scoreIntegerRequired: '点数は整数で入力してください',
  scoreUnchanged: '点数が変わっていません',
  seatDragHandle: name => `${name} をドラッグして座席順を調整`,
  seatWind: '自風',
  sessionCountLabel: count => `全 ${String(count)} 対局`,
  sessionDefaultName: count => `対局 ${String(count)}`,
  sessionListLabel: '対局リスト',
  sessionNameLabel: '対局名',
  sessionNamePlaceholder: '例 金曜会',
  sessionNameRequired: '対局名を入力してください',
  sessionSearchAria: '対局を検索',
  sessionSearchEmpty: '一致する対局がありません',
  sessionSearchPlaceholder: '絞り込み：対局名',
  sessionSwitchLabel: name => `対局を切り替え（現在「${name}」）`,
  // --- settings page ---
  settingsAboutText:
    'リーチ麻雀の点数計算と対局記録です。四麻と三麻に対応し、点数は雀魂の段位戦ルールに従います。データはブラウザのローカルにのみ保存されます。',
  settingsAboutTitle: 'このアプリについて',
  settingsBackupContentAria: 'バックアップファイルの内容',
  settingsBackupFileAria: 'バックアップファイルを選択',
  settingsClearAll: 'すべてのデータを削除',
  settingsClearBody: (sessions, entries, rule) =>
    `${String(sessions)} 件の対局 / ${String(entries)} 件の記録を削除し、計算機の下書きを消して、デフォルトルールを${rule}に、表示言語を中国語に戻します。`,
  settingsCleared: (sessions, entries) =>
    `${String(sessions)} 件の対局 / ${String(entries)} 件の記録を削除しました`,
  settingsCounts: (sessions, entries) =>
    `現在 ${String(sessions)} 件の対局、${String(entries)} 件の記録です。`,
  settingsDangerHint: rule =>
    `すべての対局、設定、計算機の下書きを削除し、デフォルトルールを${rule}に戻します。取り消せません。`,
  settingsDataTitle: 'データ管理',
  settingsExport: '全データをエクスポート',
  settingsExportCopied:
    'バックアップをダウンロードし、クリップボードにコピーしました',
  settingsExportFailed: reason => `ダウンロードに失敗しました：${reason}`,
  settingsExportNoCopy:
    'バックアップをダウンロードしましたが、クリップボードへのコピーに失敗しました',
  settingsFileReadFailed: reason =>
    `ファイルの読み込みに失敗しました：${reason}`,
  settingsImport: 'データをインポート',
  settingsImportConfirmTitle: 'インポートの確認',
  settingsImported: (sessions, entries) =>
    `${String(sessions)} 件の対局 / ${String(entries)} 件の記録をインポートしました`,
  settingsImportHint:
    'エクスポートした .json バックアップを選ぶか、内容を貼り付けてください。',
  settingsReplaceBody: (
    currentSessions,
    currentEntries,
    newSessions,
    newEntries,
  ) =>
    `現在の ${String(currentSessions)} 件の対局 / ${String(currentEntries)} 件の記録は、インポートする ${String(newSessions)} 件の対局 / ${String(newEntries)} 件の記録にすべて置き換えられます。`,
  settingsReplaceImportButton: '置き換えてインポート',
  settingsRepoHint: 'GitHub リポジトリ · ソースとフィードバック',
  settingsRuleHint: '点数計算と新規対局の初期卓です。',
  settingsRuleTitle: 'デフォルトルール',
  settingsValidateButton: 'データを検証',
  settingsVersion: build => `ビルド ${build}`,
  shareDealer: '親',
  shareDealerDouble: '2 倍',
  shareDiscarder: '放銃者',
  shareEach: '全員',
  shareNonDealer: '子',
  shortcutsButton: '? キーボード',
  situationSpecial: '特殊',
  situationTitle: '和了状況',
  situationYakuman: '役満',
  specialChankan: '槍槓',
  specialChiihou: '地和',
  specialHaitei: '海底摸月',
  specialHoutei: '河底撈魚',
  specialRinshan: '嶺上開花',
  specialTenhou: '天和',
  startScoreField: '持ち点',
  startScoreLabel: '持ち点',
  startScoreRequired: '持ち点は正の整数で入力してください',
  stepperDecrease: '減らす',
  stepperIncrease: '増やす',
  storageWriteFailed:
    'ユーザーデータをローカルストレージに保存できませんでした。ページを再読み込みすると最近の変更が失われます。',
  // --- session store errors ---
  storeDealerNotFound: '親家が見つかりません。対局を開き直してください。',
  storeDrawPotNonZero:
    '流局では供託を移動できません。供託の増減は 0 にしてください。',
  storeDuplicateEntryId:
    '同じ ID の記録が既に存在します。入力し直してください。',
  storeDuplicateSessionId:
    '同じ ID の対局が既に存在します。対局リストを開き直してください。',
  storeEntryNotFound: 'この記録は既に存在しません。対局を開き直してください。',
  storeHonbaInvalid: (count, max) =>
    `本場は 0～${String(max)} の整数です。現在 ${String(count)}`,
  storeInvalidSession: issues => `対局データの検証に失敗しました：${issues}。`,
  storeNonZeroSum: sum =>
    `点数の合計は 0 である必要があります。現在は ${sum} です。`,
  storePlayerCount: (count, min, max) =>
    `対局には ${String(min)}～${String(max)} 名のプレイヤーが必要です。現在は ${String(count)} 名です。`,
  storePlayerNotFound: 'プレイヤーが見つかりません。対局を開き直してください。',
  storePlayerOrderInvalid: '座席順は現在の全プレイヤーを含む必要があります。',
  storePotLeftover: (amount, pot) =>
    `和了では供託をすべて回収する必要があります：記録後に ${amount} 点が残ります（記入前 ${pot} 点）。`,
  storePotUnderflow: (amount, pot) =>
    `供託不足：この記録は ${amount} 点を引き取りますが、当時の供託は ${pot} 点です。先に供託を引き取った和了記録を削除してください。`,
  storeRiichiEntryInvalid:
    '立直の記録は 1 名が 1000 点単位の立直棒を支払い、同額を供託に入れる必要があります。',
  storeRoundNumberInvalid: count => `局数は正の整数です。現在 ${String(count)}`,
  storeRoundWindInvalid: '場風が選択した場風戦にありません。',
  storeRulePlayerCount: (count, expected) =>
    `この対局には ${String(expected)} 名のプレイヤーが必要です。現在は ${String(count)} 名です。`,
  storeSessionNotFound: '対局は既に存在しません。対局を開き直してください。',
  storeUncoveredPlayers: '和了と流局の記録は全プレイヤーを含む必要があります。',
  storeUnknownPlayers: '記録に対局にいないプレイヤーが含まれています。',
  storeWindCycleInvalid: '場風戦がこのルールにありません。',
  tableRuleSwitchBlocked: (count, expected) =>
    `この対局には ${String(count)} 名のプレイヤーがいますが、ルールの切り替えには ${String(expected)} 名が必要です。先に記録をすべて削除してください。`,
  tableSeatsHint:
    '座席順がそのまま進行順になります。親は東、以降順に南・西・北で、以後の記録の自風はこの並びで決まります。同点時は前方の席が上位。既存の記録はプレイヤー単位で残ります。',
  tableSeatsLabel: '座席順',
  tableSettingsHint:
    '名前、ルール、持ち点、返点、ウマを変更します。既存の記録は残ります。記録がある場合、ルール変更は座席が適合するときだけ行えます。',
  tableSettingsTitle: '対局設定',
  tableSettlementEditWarning: drift =>
    `返点とウマが釣り合わず、精算後の合計が ${drift} 点になります（0 になるはずです）。このまま保存できます。`,
  tableSettlementWarning: drift =>
    `返点とウマが釣り合わず、精算後の合計が ${drift} 点になります（0 になるはずです）。このまま作成できます。`,
  tableUmaCount: (count, expected) =>
    `ウマは ${String(expected)} 件必要です。現在は ${String(count)} 件です。`,
  tutorialProgress: (active, total) =>
    `ステップ ${String(active)} / ${String(total)}`,
  tutorialTitle: '使い方',
  umaHint:
    '最終順位ごとの加減点（千点単位、15 は +15000）。順位が上ほど大きく、返しが持ち点と同じなら各順位の合計を 0 にします。満卓でのみ精算します。',
  umaIntegerRequired: 'ウマは整数で入力してください',
  umaLabel: 'ウマ',
  umaThousandField: 'ウマ（千点）',
  // --- entry log undo ---
  undoAction: '元に戻す',
  undoDeletedEntry: label => `「${label}」の削除を元に戻す`,
  // --- update banner ---
  updateAvailable: '新しいバージョンがあります',
  updateReload: '更新',
  waitLabel: '待ち',
  warningAria: 'ヒント',
  windCycle: '場風戦',
  windCycleName: cycle =>
    ({
      east: '東風戦',
      'east-south': '東南戦',
      'east-south-west': '東南西戦',
      'east-south-west-north': '東南西北戦',
    })[cycle],
  winGroup: '和了',
  winMethodField: '和了方法',
  winMethodGroup: '和了方法',
  winnerField: '和了者',
  yakuGroupLabel: group =>
    ({
      '1han': '1飜',
      '2han': '2飜',
      '3han': '3飜',
      '6han': '6飜',
      special: '特殊',
      yakuman: '役満',
    })[group],
  yakuSectionTitle: '役とドラ',
  yakuSummary: (yakuHan, han) =>
    `役 ${String(yakuHan)} 飜 · 合計 ${String(han)} 飜`,
};
