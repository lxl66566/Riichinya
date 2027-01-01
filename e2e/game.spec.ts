import { expect, test } from '@playwright/test';

import { storageKey } from '../src/store/persistence';
import {
  createSession,
  deleteEntry,
  entryLog,
  expectBoardRow,
  expectBoardRows,
  expectCentered,
  expectNoPageErrors,
  fillField,
  runInOrder,
  seedSessions,
  standingsRow,
  watchPageErrors,
} from './helpers';

const PLAYERS = ['玩家甲', '玩家乙', '玩家丙', '玩家丁'] as const;

/** Storage key of the settings store, derived from the persistence version. */
const SETTINGS_KEY = storageKey('settings');

/** Uma the 四麻 preset pays per rank, in the display format of the board. */
const YONMA_UMA = ['+15,000', '+5,000', '-5,000', '-15,000'] as const;

/** A fresh table: equal totals, 返点差 0, uma and projection by seat rank. */
function freshRows(
  players: readonly string[],
  startScore: string,
  uma: readonly string[],
): string[][] {
  return players.map((player, index) => {
    const rankUma = uma[index] ?? '';
    return [
      `${String(index + 1)}位`,
      player,
      startScore,
      '0',
      rankUma,
      rankUma,
    ];
  });
}

test('selecting text inside a dialog keeps it open', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await page.getByRole('button', { name: /^新建(对局)?$/ }).click();
  const dialog = page.getByRole('dialog', { name: '新建对局' });
  await expect(dialog).toBeVisible();

  // A quick drag from the title into a field crosses the dialog's direct
  // children, so the trailing click targets the dialog itself; it must not
  // read as a backdrop press.
  const titleBox = await dialog
    .getByRole('heading', { name: '新建对局' })
    .boundingBox();
  const fieldBox = await dialog.getByLabel('对局名称').boundingBox();
  if (titleBox === null || fieldBox === null) {
    throw new Error('dialog boxes not measurable');
  }
  await page.mouse.move(titleBox.x + 8, titleBox.y + titleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(fieldBox.x + 40, fieldBox.y + fieldBox.height / 2, {
    steps: 4,
  });
  await page.mouse.up();
  await expect(dialog).toBeVisible();

  // A press on the backdrop dragged into the dialog is a changed mind too.
  const fieldBox2 = await dialog.getByLabel('对局名称').boundingBox();
  if (fieldBox2 === null) {
    throw new Error('dialog boxes not measurable');
  }
  await page.mouse.move(10, 10);
  await page.mouse.down();
  await page.mouse.move(fieldBox2.x + 40, fieldBox2.y + fieldBox2.height / 2, {
    steps: 4,
  });
  await page.mouse.up();
  await expect(dialog).toBeVisible();

  // The page behind the backdrop cannot scroll while the dialog is open.
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.documentElement).overflow),
    )
    .toBe('hidden');

  // A press and release that both sit on the backdrop closes.
  await page.mouse.click(10, 10);
  await expect(dialog).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.documentElement).overflow),
    )
    .not.toBe('hidden');
  expectNoPageErrors(errors);
});

test('quick hand focuses the score field and submits on Enter', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '回车牌局', playerNames: PLAYERS });

  await page.getByRole('button', { name: '快速和了' }).click();
  const hand = page.getByRole('dialog', { name: '快速和了' });
  const han = hand.getByLabel('番数');
  await expect(han).toBeFocused();
  await han.fill('2');
  await hand.getByLabel('符数').fill('40');
  await page.keyboard.press('Enter');

  await expect(hand).toBeHidden();
  await expect(page.getByText('東1局 · 1本场 · 亲家 玩家甲')).toBeVisible();
  const log = entryLog(page);
  await expect(log.getByRole('listitem')).toHaveCount(1);
  await expect(log.getByRole('listitem')).toContainText(
    '東1局 玩家甲 荣和 40符 2翻',
  );
  expectNoPageErrors(errors);
});

test('create dialog submits on Enter', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await page.getByRole('button', { name: /^新建(对局)?$/ }).click();
  const dialog = page.getByRole('dialog', { name: '新建对局' });
  await dialog.getByLabel('对局名称').fill('回车创建');
  await runInOrder(
    PLAYERS.map(
      (playerName, index) => () =>
        dialog.getByLabel(`玩家 ${String(index + 1)}`).fill(playerName),
    ),
  );
  await page.keyboard.press('Enter');

  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('heading', { level: 2, name: '回车创建' }),
  ).toBeVisible();
  expectNoPageErrors(errors);
});

test('records a 四麻 hand, corrects a total and persists it', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '周五牌局', playerNames: PLAYERS });

  await expect(
    page.getByRole('heading', { level: 2, name: '周五牌局' }),
  ).toBeVisible();
  await expect(page.getByText('4/4 人')).toBeVisible();
  await expectBoardRows(page, freshRows(PLAYERS, '25,000', YONMA_UMA));

  // 玩家甲 wins as 子 by 荣和 off 玩家丙 with 亲家 玩家乙: 30符3翻 pays 3900.
  await page.getByRole('button', { name: '调整局况' }).click();
  const roundDialog = page.getByRole('dialog', { name: '调整局况' });
  await roundDialog
    .getByRole('group', { name: '亲家' })
    .getByRole('button', { name: '玩家乙' })
    .click();
  await roundDialog.getByRole('button', { name: '保存' }).click();
  await expect(roundDialog).toBeHidden();
  await page.getByRole('button', { name: '快速和了' }).click();
  const hand = page.getByRole('dialog', { name: '快速和了' });
  await hand
    .getByRole('group', { name: '放铳者' })
    .getByRole('button', { name: '玩家丙' })
    .click();
  await fillField(hand.getByLabel('番数'), '3');
  await fillField(hand.getByLabel('符数'), '30');
  await hand.getByRole('button', { name: '记录和了' }).click();

  const log = entryLog(page);
  await expect(log.getByRole('listitem')).toHaveCount(1);
  await expect(log.getByRole('listitem')).toContainText(
    '東1局 玩家甲 荣和 30符 3翻',
  );
  await expect(log.getByRole('listitem')).toContainText('+3,900');
  // 返点差 = 点数 - 返点, 马点 from the 四麻 preset, 预计 = both applied.
  await expectBoardRow(page, '玩家甲', [
    '1位',
    '玩家甲',
    '28,900',
    '+3,900',
    '+15,000',
    '+18,900',
  ]);
  await expectBoardRow(page, '玩家丙', [
    '4位',
    '玩家丙',
    '21,100',
    '-3,900',
    '-15,000',
    '-18,900',
  ]);

  // 玩家丁 is corrected to 30000; the delta lands in the log as a 修正 entry.
  await standingsRow(page, '玩家丁')
    .getByRole('button', { name: '改分' })
    .click();
  const correct = page.getByRole('dialog', { name: '修正 玩家丁 的分数' });
  await fillField(correct.getByLabel('新的总分数'), '30000');
  await correct.getByRole('button', { name: '保存' }).click();

  await expect(log.getByRole('listitem')).toHaveCount(2);
  const correction = log.getByRole('listitem').first();
  await expect(correction).toContainText('修正 · 玩家丁');
  await expect(correction).toContainText('+5,000');
  await expectBoardRow(page, '玩家丁', [
    '1位',
    '玩家丁',
    '30,000',
    '+5,000',
    '+15,000',
    '+20,000',
  ]);
  await expectBoardRow(page, '玩家甲', [
    '2位',
    '玩家甲',
    '28,900',
    '+3,900',
    '+5,000',
    '+8,900',
  ]);

  // Removing the hand leaves the unbalanced 修正 entry alone.
  await expect(
    await deleteEntry(
      page,
      log.getByRole('listitem').filter({ hasText: '和了' }),
    ),
  ).toBeHidden();
  await expect(log.getByRole('listitem')).toHaveCount(1);
  await expect(log.getByRole('listitem')).toContainText('修正 · 玩家丁');
  await expectBoardRow(page, '玩家丁', [
    '1位',
    '玩家丁',
    '30,000',
    '+5,000',
    '+15,000',
    '+20,000',
  ]);

  // The store flushes on pagehide, so a reload reads the persisted session.
  await page.reload();
  await expect(
    page.getByRole('heading', { level: 2, name: '周五牌局' }),
  ).toBeVisible();
  await expect(log.getByRole('listitem')).toHaveCount(1);
  await expectBoardRow(page, '玩家丁', [
    '1位',
    '玩家丁',
    '30,000',
    '+5,000',
    '+15,000',
    '+20,000',
  ]);

  expectNoPageErrors(errors);
});

test('rotates the dealer and re-maps a recorded hand', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '局况牌局', playerNames: PLAYERS });

  await expect(page.getByText('東1局 · 0本场 · 亲家 玩家甲')).toBeVisible();

  // The round dialog moves east to the next player and advances the hand.
  await page.getByRole('button', { name: '调整局况' }).click();
  let roundDialog = page.getByRole('dialog', { name: '调整局况' });
  await roundDialog
    .getByRole('group', { name: '亲家' })
    .getByRole('button', { name: '玩家乙' })
    .click();
  await roundDialog
    .getByRole('group', { name: '局数' })
    .getByRole('button', { name: '局数 增加' })
    .click();
  await roundDialog.getByRole('button', { name: '保存' }).click();
  await expect(roundDialog).toBeHidden();
  await expect(page.getByText('東2局 · 0本场 · 亲家 玩家乙')).toBeVisible();
  // Keeping the dealer adds one honba instead.
  await page.getByRole('button', { name: '调整局况' }).click();
  roundDialog = page.getByRole('dialog', { name: '调整局况' });
  await roundDialog
    .getByRole('group', { name: '本场' })
    .getByRole('button', { name: '本场 增加' })
    .click();
  await roundDialog.getByRole('button', { name: '保存' }).click();
  await expect(roundDialog).toBeHidden();
  await expect(page.getByText('東2局 · 1本场 · 亲家 玩家乙')).toBeVisible();

  // The dialog can correct every field back to the opening hand.
  await page.getByRole('button', { name: '调整局况' }).click();
  roundDialog = page.getByRole('dialog', { name: '调整局况' });
  // The hint stays in the round-state bar instead of repeating in the dialog.
  await expect(
    roundDialog.getByText('调整局况只影响之后的记分，已有记录按玩家保留。'),
  ).toHaveCount(0);
  await expect(
    page.getByText('调整局况只影响之后的记分，已有记录按玩家保留。'),
  ).toBeVisible();
  await roundDialog
    .getByRole('group', { name: '亲家' })
    .getByRole('button', { name: '玩家甲' })
    .click();
  await roundDialog
    .getByRole('group', { name: '局数' })
    .getByRole('button', { name: '局数 减少' })
    .click();
  await roundDialog
    .getByRole('group', { name: '本场' })
    .getByRole('button', { name: '本场 减少' })
    .click();
  await roundDialog.getByRole('button', { name: '保存' }).click();
  await expect(roundDialog).toBeHidden();
  await expect(page.getByText('東1局 · 0本场 · 亲家 玩家甲')).toBeVisible();

  // 玩家乙 wins as 子 by 荣和 off 玩家丙 with 玩家甲 dealing: 30符3翻 pays 3900.
  await page.getByRole('button', { name: '快速和了' }).click();
  const hand = page.getByRole('dialog', { name: '快速和了' });
  await hand
    .getByRole('group', { name: '和了者' })
    .getByRole('button', { name: '玩家乙' })
    .click();
  await hand
    .getByRole('group', { name: '放铳者' })
    .getByRole('button', { name: '玩家丙' })
    .click();
  await fillField(hand.getByLabel('番数'), '3');
  await fillField(hand.getByLabel('符数'), '30');
  await hand.getByRole('button', { name: '记录和了' }).click();
  // The child win rotates the dealer to the next seat and advances the hand.
  await expect(page.getByText('東2局 · 0本场 · 亲家 玩家乙')).toBeVisible();
  const log = entryLog(page);
  await expect(log.getByRole('listitem')).toContainText(
    '東1局 玩家乙 荣和 30符 3翻',
  );
  await expectBoardRow(page, '玩家乙', [
    '1位',
    '玩家乙',
    '28,900',
    '+3,900',
    '+15,000',
    '+18,900',
  ]);
  await expectBoardRow(page, '玩家丙', [
    '4位',
    '玩家丙',
    '21,100',
    '-3,900',
    '-15,000',
    '-18,900',
  ]);

  // Correcting the table dealer later leaves the stored entry untouched.
  await page.getByRole('button', { name: '调整局况' }).click();
  await roundDialog
    .getByRole('group', { name: '亲家' })
    .getByRole('button', { name: '玩家乙' })
    .click();
  await roundDialog.getByRole('button', { name: '保存' }).click();
  await expect(roundDialog).toBeHidden();
  await expectBoardRow(page, '玩家乙', [
    '1位',
    '玩家乙',
    '28,900',
    '+3,900',
    '+15,000',
    '+18,900',
  ]);

  // Editing the hand re-maps the same fu/han to the corrected dealer: the
  // dealer ron now pays 5800 instead of the child 3900, without manual math.
  await log
    .getByRole('listitem')
    .filter({ hasText: '和了' })
    .getByRole('button', { name: '编辑' })
    .click();
  const edit = page.getByRole('dialog', { name: '编辑记录' });
  await edit
    .getByRole('group', { name: '亲家' })
    .getByRole('button', { name: '玩家乙' })
    .click();
  await expect(edit).toContainText('+5,800');
  await expect(edit).toContainText('-5,800');
  await edit.getByRole('button', { name: '保存' }).click();
  await expect(edit).toBeHidden();
  await expect(log.getByRole('listitem')).toHaveCount(1);
  await expect(log.getByRole('listitem')).toContainText(
    '東1局 玩家乙 荣和 30符 3翻',
  );
  await expectBoardRow(page, '玩家乙', [
    '1位',
    '玩家乙',
    '30,800',
    '+5,800',
    '+15,000',
    '+20,800',
  ]);
  await expectBoardRow(page, '玩家丙', [
    '4位',
    '玩家丙',
    '19,200',
    '-5,800',
    '-15,000',
    '-20,800',
  ]);

  expectNoPageErrors(errors);
});

test('cycles a shortened wind ladder instead of leaving the rule winds', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '轮转牌局', playerNames: PLAYERS });

  // The round dialog offers only the winds of the selected ladder.
  await page.getByRole('button', { name: '调整局况' }).click();
  const roundDialog = page.getByRole('dialog', { name: '调整局况' });
  await roundDialog
    .getByRole('group', { exact: true, name: '场风轮转' })
    .getByRole('button', { name: '东风轮' })
    .click();
  await expect(
    roundDialog
      .getByRole('group', { exact: true, name: '场风' })
      .getByRole('button'),
  ).toHaveCount(1);
  await roundDialog.getByRole('button', { name: '保存' }).click();
  await expect(roundDialog).toBeHidden();

  // A child win advances the hand; past the ladder's last hand the marker
  // wraps back into east 1 instead of leaving the ladder.
  const recordChildWin = async (
    winner: string,
    discarder: string,
  ): Promise<void> => {
    await page.getByRole('button', { name: '快速和了' }).click();
    const hand = page.getByRole('dialog', { name: '快速和了' });
    await hand
      .getByRole('group', { name: '和了者' })
      .getByRole('button', { name: winner })
      .click();
    await hand
      .getByRole('group', { name: '放铳者' })
      .getByRole('button', { name: discarder })
      .click();
    await hand.getByRole('button', { name: '记录和了' }).click();
    await expect(hand).toBeHidden();
  };
  await recordChildWin('玩家乙', '玩家丙');
  await expect(page.getByText('東2局 · 0本场 · 亲家 玩家乙')).toBeVisible();
  await recordChildWin('玩家丙', '玩家乙');
  await expect(page.getByText('東3局 · 0本场 · 亲家 玩家丙')).toBeVisible();
  await recordChildWin('玩家丁', '玩家乙');
  await expect(page.getByText('東4局 · 0本场 · 亲家 玩家丁')).toBeVisible();
  await recordChildWin('玩家甲', '玩家乙');
  await expect(page.getByText('東1局 · 0本场 · 亲家 玩家甲')).toBeVisible();

  expectNoPageErrors(errors);
});

test('renders the whole app in Japanese after the switch', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '周五牌局', playerNames: PLAYERS });
  await page.getByRole('button', { name: '快速和了' }).click();
  await page
    .getByRole('dialog', { name: '快速和了' })
    .getByRole('button', { name: '记录和了' })
    .click();

  // The header switch is the only one a desktop viewport renders.
  await page.getByRole('button', { name: '语言' }).click();
  await page.getByRole('menuitemradio', { name: '日本語' }).click();

  // Game page: shell, board and the recorded hand all follow the language.
  await expect(page.getByRole('heading', { name: '対局記録' })).toBeVisible();
  await expect(page.getByRole('heading', { name: '現在の点数' })).toBeVisible();
  const log = page.getByRole('list', { name: '記録一覧' });
  await expect(log.getByRole('listitem')).toContainText(
    '東1局 玩家甲 ロン 30符 3飜',
  );

  const nav = page.getByRole('navigation', { name: 'メインナビゲーション' });
  await nav.getByRole('link', { exact: true, name: '設定' }).click();
  await expect(
    page.getByRole('heading', { level: 2, name: 'デフォルトルール' }),
  ).toBeVisible();

  await nav.getByRole('link', { exact: true, name: '役と点数表' }).click();
  // The reference page shows one panel at a time; open the yaku table.
  await page.getByRole('button', { name: '役一覧' }).click();
  await expect(
    page.getByRole('heading', { level: 2, name: '役一覧' }),
  ).toBeVisible();

  expectNoPageErrors(errors);
});

test('creates and deletes a 三麻 session', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, {
    name: '三麻牌局',
    playerNames: ['三麻甲', '三麻乙', '三麻丙'],
    rule: 'sanma',
  });

  await expect(
    page.getByRole('heading', { level: 2, name: '三麻牌局' }),
  ).toBeVisible();
  await expect(page.getByText('三麻', { exact: true })).toBeVisible();
  await expect(page.getByText('3/3 人')).toBeVisible();
  // 三麻 starts at 35000 with uma 15/0/-15, so the projections are the uma.
  await expectBoardRows(
    page,
    freshRows(['三麻甲', '三麻乙', '三麻丙'], '35,000', [
      '+15,000',
      '0',
      '-15,000',
    ]),
  );

  await page.getByRole('button', { exact: true, name: '删除' }).click();
  const confirm = page.getByRole('dialog', { name: '删除对局' });
  await expect(confirm).toContainText('删除「三麻牌局」及其全部记录？');
  await confirm.getByRole('button', { exact: true, name: '删除' }).click();

  await expect(confirm).toBeHidden();
  await expect(page.getByText('还没有对局')).toBeVisible();

  expectNoPageErrors(errors);
});

test('declares riichi and settles the pot in a quick hand', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '供托牌局', playerNames: PLAYERS });

  await expect(page.getByText('供托 0')).toBeVisible();
  // One tap moves 1000 points from the player into the pot.
  await standingsRow(page, '玩家乙')
    .getByRole('button', { name: '立直' })
    .click();

  await expect(page.getByText('供托 1')).toBeVisible();
  await expectBoardRow(page, '玩家乙', [
    '4位',
    '玩家乙',
    '24,000',
    '-1,000',
    '-15,000',
    '-16,000',
  ]);
  const log = entryLog(page);
  const riichi = log.getByRole('listitem');
  await expect(riichi).toHaveCount(1);
  await expect(riichi).toContainText('立直 · 玩家乙');
  await expect(riichi).toContainText('-1,000');
  await expect(riichi).toContainText('+1,000');

  // 親荣和 30符3翻 (5800) plus the stick the winner takes back out of the pot.
  await page.getByRole('button', { name: '快速和了' }).click();
  const hand = page.getByRole('dialog', { name: '快速和了' });
  const sticks = hand.getByLabel('供托（立直棒）');
  // A new hand starts with the whole pot and may not leave part of it behind.
  await expect(sticks).toHaveValue('1');
  await fillField(sticks, '0');
  await expect(hand).toContainText(
    '牌局还有 1000 点供托未取走，已填 0 根；和了必须取走全部供托',
  );
  await expect(hand.getByRole('button', { name: '记录和了' })).toBeDisabled();
  await fillField(sticks, '1');
  await hand.getByRole('button', { name: '记录和了' }).click();

  await expect(page.getByText('供托 0')).toBeVisible();
  await expectBoardRow(page, '玩家甲', [
    '1位',
    '玩家甲',
    '31,800',
    '+6,800',
    '+15,000',
    '+21,800',
  ]);
  await expectBoardRow(page, '玩家乙', [
    '4位',
    '玩家乙',
    '18,200',
    '-6,800',
    '-15,000',
    '-21,800',
  ]);
  await expect(log.getByRole('listitem')).toHaveCount(2);
  await expect(log.getByRole('listitem').first()).toContainText(
    '東1局 玩家甲 荣和 30符 3翻',
  );
  await expect(log.getByRole('listitem').first()).toContainText('-1,000');

  expectNoPageErrors(errors);
});

test('quick draw splits the noten payment and advances the round', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '流局牌局', playerNames: PLAYERS });

  // One riichi stick sits in the pot; a draw must leave it untouched.
  await standingsRow(page, '玩家乙')
    .getByRole('button', { name: '立直' })
    .click();
  await expect(page.getByText('供托 1')).toBeVisible();

  // Dealer tenpai: 3000 from the three noten seats, renchan with honba 1.
  await page.getByRole('button', { name: '快速流局' }).click();
  const draw = page.getByRole('dialog', { name: '快速流局' });
  await draw
    .getByRole('group', { name: '听牌' })
    .getByRole('button', { name: '玩家甲' })
    .click();
  await expect(draw).toContainText('记录：東1局 流局 听牌：玩家甲');
  await expect(draw).toContainText('下局：连庄 · 亲家 玩家甲 · 本场 1');
  await draw.getByRole('button', { name: '记录流局' }).click();
  await expect(draw).toBeHidden();

  await expect(page.getByText('東1局 · 1本场 · 亲家 玩家甲')).toBeVisible();
  await expect(page.getByText('供托 1')).toBeVisible();
  await expectBoardRow(page, '玩家甲', [
    '1位',
    '玩家甲',
    '28,000',
    '+3,000',
    '+15,000',
    '+18,000',
  ]);
  const log = entryLog(page);
  await expect(log.getByRole('listitem').first()).toContainText(
    '東1局 流局 听牌：玩家甲',
  );

  // Dealer noten: east rotates and the honba carries over.
  await page.getByRole('button', { name: '快速流局' }).click();
  const second = page.getByRole('dialog', { name: '快速流局' });
  await second
    .getByRole('group', { name: '听牌' })
    .getByRole('button', { name: '玩家乙' })
    .click();
  await expect(second).toContainText('下局：轮庄 · 亲家 玩家乙 · 本场 2');
  await second.getByRole('button', { name: '记录流局' }).click();
  await expect(second).toBeHidden();
  await expect(page.getByText('東2局 · 2本场 · 亲家 玩家乙')).toBeVisible();
  await expect(log.getByRole('listitem').first()).toContainText(
    '東1局 流局 听牌：玩家乙 1本场',
  );

  // Editing the first draw re-opens the quick dialog with its tenpai picks.
  await log
    .getByRole('listitem')
    .filter({ hasText: '听牌：玩家甲' })
    .getByRole('button', { name: '编辑' })
    .click();
  const edit = page.getByRole('dialog', { name: '编辑记录' });
  await expect(
    edit
      .getByRole('group', { name: '听牌' })
      .getByRole('button', { name: '玩家甲' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await edit
    .getByRole('group', { name: '听牌' })
    .getByRole('button', { name: '玩家丙' })
    .click();
  await expect(edit).toContainText('记录：東1局 流局 听牌：玩家甲、玩家丙');
  await edit.getByRole('button', { name: '保存' }).click();
  await expect(edit).toBeHidden();
  // The edit re-splits the payment but never moves the round state.
  await expect(page.getByText('東2局 · 2本场 · 亲家 玩家乙')).toBeVisible();
  await expectBoardRow(page, '玩家甲', [
    '1位',
    '玩家甲',
    '25,500',
    '+500',
    '+15,000',
    '+15,500',
  ]);

  expectNoPageErrors(errors);
});

test('rejects a quick hand that overdraws the pot', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '透支牌局', playerNames: PLAYERS });

  await page.getByRole('button', { name: '快速和了' }).click();
  const hand = page.getByRole('dialog', { name: '快速和了' });
  const submit = hand.getByRole('button', { name: '记录和了' });

  await fillField(hand.getByLabel('供托（立直棒）'), '2');
  await expect(hand).toContainText(
    '供托不足：需取走 2000 点，当前供托 0 点，请先在牌局中记录立直',
  );
  await expect(submit).toBeDisabled();

  // A declared stick makes exactly one available.
  await fillField(hand.getByLabel('供托（立直棒）'), '1');
  await expect(hand).toContainText(
    '供托不足：需取走 1000 点，当前供托 0 点，请先在牌局中记录立直',
  );
  await expect(submit).toBeDisabled();

  await fillField(hand.getByLabel('供托（立直棒）'), '0');
  await expect(submit).toBeEnabled();
  await hand.getByRole('button', { name: '取消' }).click();
  await expect(hand).toBeHidden();
  await expect(
    page.getByText('还没有记录，用「快速和了」或「手动录入」开始记分。'),
  ).toBeVisible();

  expectNoPageErrors(errors);
});

test('manual entry records a riichi and checks the hand balance', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '手动供托', playerNames: PLAYERS });

  // A riichi entry only asks for the declarer and the stick count.
  await page.getByRole('button', { name: '手动录入' }).click();
  let dialog = page.getByRole('dialog', { name: '手动录入' });
  await dialog
    .getByRole('group', { name: '记录类型' })
    .getByRole('button', { name: '立直' })
    .click();
  await dialog
    .getByRole('group', { name: '立直者' })
    .getByRole('button', { name: '玩家丁' })
    .click();
  await expect(dialog.getByLabel('供托（立直棒）')).toHaveValue('1');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByText('供托 1')).toBeVisible();
  await expectBoardRow(page, '玩家丁', [
    '4位',
    '玩家丁',
    '24,000',
    '-1,000',
    '-15,000',
    '-16,000',
  ]);
  const entry = entryLog(page).getByRole('listitem');
  await expect(entry).toContainText('立直 · 玩家丁');
  await expect(entry).toContainText('+1,000');

  // A hand takes the whole pot, so the balance check rejects deltas that do not
  // end at zero against it.
  await page.getByRole('button', { name: '手动录入' }).click();
  dialog = page.getByRole('dialog', { name: '手动录入' });
  await fillField(dialog.getByLabel('说明'), '手动静和');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog).toContainText('点数与供托合计必须为 0，当前为 -1,000');
  await fillField(dialog.getByLabel('玩家甲'), '1000');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByText('供托 0')).toBeVisible();
  await expectBoardRow(page, '玩家甲', [
    '1位',
    '玩家甲',
    '26,000',
    '+1,000',
    '+15,000',
    '+16,000',
  ]);
  // Manual entries carry no winner roles, so the round state stays put.
  await expect(page.getByText('東1局 · 0本场 · 亲家 玩家甲')).toBeVisible();

  expectNoPageErrors(errors);
});

test('create dialog follows the default rule from settings', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/settings');
  const defaultRule = page.getByRole('group', { name: '默认规则' });
  await defaultRule.getByRole('button', { name: '三麻' }).click();
  // The store writes behind a debounce, so wait for the payload, not the UI.
  await expect
    .poll(() => page.evaluate(key => localStorage.getItem(key), SETTINGS_KEY))
    .toContain('sanma');

  await page.goto('./#/game');
  await page.getByRole('button', { name: '新建对局' }).click();
  const dialog = page.getByRole('dialog', { name: '新建对局' });
  await expectCentered(dialog);
  await expect(
    dialog
      .getByRole('group', { name: '规则' })
      .getByRole('button', { name: '三麻' }),
  ).toHaveAttribute('aria-pressed', 'true');
  // 三麻 preset: 35000 start and return score, uma 15/0/-15.
  await expect(dialog.getByLabel('起手分数', { exact: true })).toHaveValue(
    '35000',
  );
  await expect(dialog.getByLabel('返点', { exact: true })).toHaveValue('35000');
  await expect(dialog.getByLabel('1位')).toHaveValue('15');
  await expect(dialog.getByLabel('2位')).toHaveValue('0');
  await expect(dialog.getByLabel('3位')).toHaveValue('-15');
  await expect(dialog.getByLabel('玩家 3')).toBeVisible();
  await expect(dialog.getByLabel('玩家 4')).toBeHidden();

  await dialog.getByRole('button', { name: '取消' }).click();
  await expect(dialog).toBeHidden();

  expectNoPageErrors(errors);
});

test('new session dialog fits every field at 1280x800', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.setViewportSize({ height: 800, width: 1280 });
  await page.goto('./#/game');
  await page.getByRole('button', { name: /^新建(对局)?$/ }).click();
  const dialog = page.getByRole('dialog', { name: '新建对局' });
  const form = dialog.locator('.game-form');

  // The four 马点 fields and the trailing hint stay visible without clipping.
  await expect
    .poll(() =>
      form.evaluate(
        element => element.scrollHeight - element.clientHeight <= 1,
      ),
    )
    .toBe(true);
  await expect
    .poll(() =>
      dialog.evaluate(
        element => element.scrollHeight - element.clientHeight <= 1,
      ),
    )
    .toBe(true);
  await expect(dialog.getByRole('button', { name: '创建' })).toBeInViewport({
    ratio: 1,
  });
  await runInOrder(
    ['玩家 1', '玩家 2', '玩家 3', '玩家 4', '1位', '2位', '3位', '4位'].map(
      label => () =>
        expect(dialog.getByLabel(label, { exact: true })).toBeInViewport({
          ratio: 1,
        }),
    ),
  );
  await expect(
    dialog.getByText(
      '默认桌型与数值来自设置里的默认规则，可在此切换；之后仍可随时改分。',
    ),
  ).toBeInViewport({ ratio: 1 });

  // 三麻 puts its three inputs on one row instead of leaving an empty cell.
  await dialog
    .getByRole('group', { name: '规则' })
    .getByRole('button', { name: '三麻' })
    .click();
  await expect(dialog.getByLabel('玩家 4')).toBeHidden();
  const rows = await dialog
    .locator('.game-field-row--three')
    .evaluateAll(elements =>
      elements.map(element =>
        [...element.children].map(child => {
          const rect = child.getBoundingClientRect();
          return { x: rect.x, y: rect.y };
        }),
      ),
    );
  expect(rows).toHaveLength(2);
  for (const row of rows) {
    expect(row).toHaveLength(3);
    const [, middle, right] = row;
    if (middle === undefined || right === undefined) {
      throw new Error('sanma row is missing fields');
    }
    expect(new Set(row.map(cell => Math.round(cell.y))).size).toBe(1);
    expect(right.x).toBeGreaterThan(middle.x);
  }
  await expect(dialog.getByLabel('3位', { exact: true })).toBeInViewport({
    ratio: 1,
  });

  // The same form stays usable on a phone viewport.
  await page.setViewportSize({ height: 844, width: 390 });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('玩家 3')).toBeInViewport({ ratio: 1 });
  await expect(dialog.getByLabel('3位', { exact: true })).toBeInViewport({
    ratio: 1,
  });
  await expect(
    dialog.getByText(
      '默认桌型与数值来自设置里的默认规则，可在此切换；之后仍可随时改分。',
    ),
  ).toBeInViewport({ ratio: 1 });

  expectNoPageErrors(errors);
});

test('switching the rule keeps customized score fields', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await page.getByRole('button', { name: '新建对局' }).click();
  const dialog = page.getByRole('dialog', { name: '新建对局' });

  await fillField(dialog.getByLabel('起手分数', { exact: true }), '30000');
  await dialog
    .getByRole('group', { name: '规则' })
    .getByRole('button', { name: '三麻' })
    .click();

  // The typed start score survives; untouched fields follow the new rule.
  await expect(dialog.getByLabel('起手分数', { exact: true })).toHaveValue(
    '30000',
  );
  await expect(dialog.getByLabel('返点', { exact: true })).toHaveValue('35000');
  await expect(dialog.getByLabel('1位')).toHaveValue('15');
  await expect(dialog.getByLabel('3位')).toHaveValue('-15');

  expectNoPageErrors(errors);
});

test('create dialog warns when the table cannot settle', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await page.getByRole('button', { name: /^新建(对局)?$/ }).click();
  const dialog = page.getByRole('dialog', { name: '新建对局' });
  const warning = dialog.getByText(/返点与马点不平衡/);

  // The 四麻 preset settles to zero, so the form starts without a warning.
  await expect(warning).toBeHidden();

  // One seat paying +10,000 instead of +5,000 leaves the table creating 5,000.
  await fillField(dialog.getByLabel('2位'), '10');
  await expect(
    dialog.getByText(
      '返点与马点不平衡：全场结算合计 +5,000 点（应为 0），仍可创建。',
    ),
  ).toBeVisible();

  await fillField(dialog.getByLabel('2位'), '5');
  await expect(warning).toBeHidden();

  // The warning is advisory: the host may have a reason for an uneven table.
  await fillField(dialog.getByLabel('2位'), '10');
  await fillField(dialog.getByLabel('对局名称'), '不平牌局');
  await runInOrder(
    PLAYERS.map(
      (playerName, index) => () =>
        fillField(dialog.getByLabel(`玩家 ${String(index + 1)}`), playerName),
    ),
  );
  await dialog.getByRole('button', { name: '创建' }).click();
  await expect(dialog).toBeHidden();

  await expect(
    page.getByRole('heading', { level: 2, name: '不平牌局' }),
  ).toBeVisible();
  await expectBoardRow(page, '玩家乙', [
    '2位',
    '玩家乙',
    '25,000',
    '0',
    '+10,000',
    '+10,000',
  ]);

  expectNoPageErrors(errors);
});

test('field hints reveal explanations outside the scrolling form', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await page.getByRole('button', { name: '新建对局' }).click();
  const dialog = page.getByRole('dialog', { name: '新建对局' });

  const hints = [
    { marker: /结算基准/, panel: /返点差 = 点数 − 返点/ },
    { marker: /按最终顺位加减/, panel: /15 即 \+15000/ },
  ];
  await runInOrder(
    hints.map(hint => async () => {
      const trigger = dialog.getByRole('button', { name: hint.marker });
      const panel = dialog.getByText(hint.panel);
      await expect(panel).toBeHidden();
      await trigger.hover();
      await expect(panel).toBeVisible();
      // A full viewport ratio fails once the scrolling form clips the panel.
      await expect(panel).toBeInViewport({ ratio: 1 });
      await page.mouse.move(0, 0);
      await expect(panel).toBeHidden();
    }),
  );

  // Keyboard focus reveals the same panel, so the marker is not hover-only.
  const marker = dialog.getByRole('button', { name: /结算基准/ });
  const returnPanel = dialog.getByText(/返点差 = 点数 − 返点/);
  await marker.focus();
  await expect(returnPanel).toBeVisible();

  // A click pins the panel open past the pointer leaving, and Escape closes
  // only the panel while the dialog stays.
  await marker.click();
  await page.mouse.move(0, 0);
  await expect(returnPanel).toBeVisible();
  await expect(marker).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(returnPanel).toBeHidden();
  await expect(dialog).toBeVisible();

  await dialog.getByRole('button', { name: '取消' }).click();
  await expect(dialog).toBeHidden();

  expectNoPageErrors(errors);
});

test('incomplete table warns and hides uma', async ({ page }) => {
  const errors = watchPageErrors(page);
  await seedSessions(page, [
    {
      createdAt: 1,
      entries: [],
      id: 'incomplete',
      name: '三人四麻',
      players: ['甲', '乙', '丙'].map((name, seat) => ({
        id: `seat-${String(seat)}`,
        name: `玩家${name}`,
      })),
      returnScore: 25000,
      rule: 'yonma',
      startScore: 25000,
      uma: [15, 5, -5, -15],
    },
  ]);

  await expect(
    page.getByRole('heading', { level: 2, name: '三人四麻' }),
  ).toBeVisible();
  await expect(page.getByText(/当前 3\/4 人，马点与预计/)).toBeVisible();
  await expect(page.getByRole('columnheader', { name: '马点' })).toHaveCount(0);
  await expect(page.getByRole('columnheader', { name: '预计' })).toHaveCount(0);
  await expectBoardRows(page, [
    ['1位', '玩家甲', '25,000', '0'],
    ['2位', '玩家乙', '25,000', '0'],
    ['3位', '玩家丙', '25,000', '0'],
  ]);

  expectNoPageErrors(errors);
});

test('edits the session name and table in one dialog', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '合并牌局', playerNames: PLAYERS });

  await page.getByRole('button', { name: '牌局设置' }).click();
  const dialog = page.getByRole('dialog', { name: '牌局设置' });
  await expect(dialog.getByLabel('对局名称')).toHaveValue('合并牌局');
  await fillField(dialog.getByLabel('对局名称'), '改名牌局');
  await fillField(dialog.getByLabel('2位'), '10');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog).toBeHidden();

  const renamed = ['2位', '玩家乙', '25,000', '0', '+10,000', '+10,000'];
  await expect(
    page.getByRole('heading', { level: 2, name: '改名牌局' }),
  ).toBeVisible();
  await expectBoardRow(page, '玩家乙', renamed);
  await page.reload();
  await expect(
    page.getByRole('heading', { level: 2, name: '改名牌局' }),
  ).toBeVisible();
  await expectBoardRow(page, '玩家乙', renamed);

  expectNoPageErrors(errors);
});

test('renames a player from the board action', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '改名牌局', playerNames: PLAYERS });

  await standingsRow(page, '玩家乙')
    .getByRole('button', { name: '改名' })
    .click();
  const dialog = page.getByRole('dialog', { name: '重命名玩家' });
  await expect(dialog.getByLabel('玩家名称')).toHaveValue('玩家乙');
  await fillField(dialog.getByLabel('玩家名称'), '梅');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog).toBeHidden();

  const renamed = ['2位', '梅', '25,000', '0', '+5,000', '+5,000'];
  await expectBoardRow(page, '梅', renamed);
  await page.reload();
  await expectBoardRow(page, '梅', renamed);
  await expect(page.getByText('玩家乙')).toHaveCount(0);

  expectNoPageErrors(errors);
});

test('refuses to delete a riichi entry whose stick was taken', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '供托撤销', playerNames: PLAYERS });

  await standingsRow(page, '玩家甲')
    .getByRole('button', { name: '立直' })
    .click();
  await page.getByRole('button', { name: '快速和了' }).click();
  const hand = page.getByRole('dialog', { name: '快速和了' });
  await fillField(hand.getByLabel('供托（立直棒）'), '1');
  await hand.getByRole('button', { name: '记录和了' }).click();
  await expect(page.getByText('供托 0')).toBeVisible();

  const log = entryLog(page);
  await expect(log.getByRole('listitem')).toHaveCount(2);
  await log
    .getByRole('listitem')
    .filter({ hasText: '立直 · 玩家甲' })
    .getByRole('button', { name: '删除' })
    .click();

  const confirm = page.getByRole('dialog', { name: '删除记录' });
  await confirm.getByRole('button', { name: '删除' }).click();
  // The store refuses in Chinese and the dialog stays open holding the entry.
  await expect(confirm).toContainText(
    '供托不足：这条记录要取走 1,000 点，但当时供托只有 0 点；请先删除取走供托的和了记录。',
  );
  await confirm.getByRole('button', { name: '取消' }).click();
  await expect(confirm).toBeHidden();

  await expect(log.getByRole('listitem')).toHaveCount(2);
  await expectBoardRow(page, '玩家甲', [
    '1位',
    '玩家甲',
    '30,800',
    '+5,800',
    '+15,000',
    '+20,800',
  ]);

  expectNoPageErrors(errors);
});

test('deleting a riichi entry restores the score', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '立直撤销', playerNames: PLAYERS });

  await standingsRow(page, '玩家丙')
    .getByRole('button', { name: '立直' })
    .click();
  await expect(page.getByText('供托 1')).toBeVisible();
  await expectBoardRow(page, '玩家丙', [
    '4位',
    '玩家丙',
    '24,000',
    '-1,000',
    '-15,000',
    '-16,000',
  ]);

  const log = entryLog(page);
  await expect(await deleteEntry(page, log.getByRole('listitem'))).toBeHidden();

  await expect(log).toBeHidden();
  await expect(page.getByText('供托 0')).toBeVisible();
  await expectBoardRows(page, freshRows(PLAYERS, '25,000', YONMA_UMA));

  expectNoPageErrors(errors);
});

test('the session picker filters, and the active tab persists and syncs', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '周五牌局', playerNames: PLAYERS });
  await createSession(page, { name: '周六牌局', playerNames: PLAYERS });
  await createSession(page, {
    name: '三麻练习',
    playerNames: ['三麻甲', '三麻乙', '三麻丙'],
    rule: 'sanma',
  });

  // Creating a session selects it; the picker lists every session vertically.
  await page
    .getByRole('button', { name: '切换对局，当前「三麻练习」' })
    .click();
  const picker = page.getByRole('dialog', { name: '对局列表' });
  await expect(picker).toBeVisible();
  await expect(picker.getByLabel('搜索对局')).toBeFocused();
  await expect(picker.getByText('共 3 个对局')).toBeVisible();
  await expect(
    picker.getByRole('button', { name: '三麻练习' }),
  ).toHaveAttribute('aria-current', 'true');

  // Typing narrows the list to the matching sessions.
  await fillField(picker.getByLabel('搜索对局'), '牌局');
  await expect(picker.getByText('共 2 个对局')).toBeVisible();
  await expect(picker.getByRole('button', { name: '三麻练习' })).toBeHidden();
  await picker.getByRole('button', { name: '周五牌局' }).click();
  await expect(picker).toBeHidden();
  await expect(
    page.getByRole('heading', { level: 2, name: '周五牌局' }),
  ).toBeVisible();

  // The selection lives in storage, so a reload keeps the tab instead of
  // falling back to the newest session.
  await page.reload();
  await expect(
    page.getByRole('button', { name: '切换对局，当前「周五牌局」' }),
  ).toBeVisible();

  // A second browser tab picking another session moves this page along.
  const other = await page.context().newPage();
  await other.goto('./#/game');
  await other
    .getByRole('button', { name: '切换对局，当前「周五牌局」' })
    .click();
  const otherPicker = other.getByRole('dialog', { name: '对局列表' });
  await fillField(otherPicker.getByLabel('搜索对局'), '三麻');
  await otherPicker.getByRole('button', { name: '三麻练习' }).click();
  await expect(otherPicker).toBeHidden();
  await expect(
    page.getByRole('heading', { level: 2, name: '三麻练习' }),
  ).toBeVisible();

  await other.close();
  expectNoPageErrors(errors);
});

/** Rows after 玩家丙 declared a stick and a 荣和 of 5800 took it back. */
const PAID_POT_ROWS: readonly (readonly string[])[] = [
  ['1位', '玩家甲', '31,800', '+6,800', '+15,000', '+21,800'],
  ['2位', '玩家丁', '25,000', '0', '+5,000', '+5,000'],
  ['3位', '玩家丙', '24,000', '-1,000', '-5,000', '-6,000'],
  ['4位', '玩家乙', '19,200', '-5,800', '-15,000', '-20,800'],
];

/** The same table with only the stick declared, the hand deleted. */
const PAID_STICK_ROWS: readonly (readonly string[])[] = [
  ['1位', '玩家甲', '25,000', '0', '+15,000', '+15,000'],
  ['2位', '玩家乙', '25,000', '0', '+5,000', '+5,000'],
  ['3位', '玩家丁', '25,000', '0', '-5,000', '-5,000'],
  ['4位', '玩家丙', '24,000', '-1,000', '-15,000', '-16,000'],
];

test('undo restores a deleted entry at its old position', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '撤销牌局', playerNames: PLAYERS });
  const log = entryLog(page);
  const undo = page.getByRole('button', { name: /^撤销删除/ });
  await expect(undo).toBeHidden();

  await standingsRow(page, '玩家丙')
    .getByRole('button', { name: '立直' })
    .click();
  await page.getByRole('button', { name: '快速和了' }).click();
  const hand = page.getByRole('dialog', { name: '快速和了' });
  await fillField(hand.getByLabel('供托（立直棒）'), '1');
  await hand.getByRole('button', { name: '记录和了' }).click();
  await expect(page.getByText('供托 0')).toBeVisible();
  await expectBoardRows(page, PAID_POT_ROWS);

  // A hand that took the stick leaves the pot empty; restoring it must replay
  // the same pot order, so the rows come back unchanged.
  await expect(
    await deleteEntry(
      page,
      log.getByRole('listitem').filter({ hasText: '和了' }),
    ),
  ).toBeHidden();
  await expect(log.getByRole('listitem')).toHaveCount(1);
  await expectBoardRows(page, PAID_STICK_ROWS);
  await expect(undo).toBeVisible();
  await expect(undo).toHaveAccessibleName(
    '撤销删除「東1局 玩家甲 荣和 30符 3翻」',
  );

  await undo.click();
  await expect(undo).toBeHidden();
  await expect(log.getByRole('listitem')).toHaveCount(2);
  await expect(log.getByRole('listitem').first()).toContainText(
    '東1局 玩家甲 荣和 30符 3翻',
  );
  await expectBoardRows(page, PAID_POT_ROWS);

  // The single undo slot now holds the hand; deleting the stick replaces it.
  await expect(
    await deleteEntry(
      page,
      log.getByRole('listitem').filter({ hasText: '和了' }),
    ),
  ).toBeHidden();
  await expectBoardRows(page, PAID_STICK_ROWS);
  await expect(
    await deleteEntry(
      page,
      log.getByRole('listitem').filter({ hasText: '立直 · 玩家丙' }),
    ),
  ).toBeHidden();
  await expect(log).toBeHidden();
  await expectBoardRows(page, freshRows(PLAYERS, '25,000', YONMA_UMA));
  await expect(page.getByText('供托 0')).toBeVisible();

  await undo.click();
  await expect(undo).toBeHidden();
  await expect(page.getByText('供托 1')).toBeVisible();
  await expectBoardRows(page, PAID_STICK_ROWS);

  expectNoPageErrors(errors);
});

test('the undo window expires on its own', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '撤销过期', playerNames: PLAYERS });
  const log = entryLog(page);

  await standingsRow(page, '玩家乙')
    .getByRole('button', { name: '立直' })
    .click();
  const undo = page.getByRole('button', { name: /^撤销删除/ });
  await expect(await deleteEntry(page, log.getByRole('listitem'))).toBeHidden();
  await expect(undo).toBeVisible();

  // One level only: the deletion stays restorable for the window, then closes.
  await expect(undo).toBeHidden({ timeout: 15_000 });
  await expect(log).toBeHidden();

  expectNoPageErrors(errors);
});

test('reorders seats for later records only', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '座位牌局', playerNames: PLAYERS });

  await page.getByRole('button', { name: '牌局设置' }).click();
  const dialog = page.getByRole('dialog', { name: '牌局设置' });
  // The form scrolls internally; drag from the visible seat list.
  const centers = await dialog.evaluate(element => {
    const form = element.querySelector('.game-form');
    if (form instanceof HTMLElement) {
      form.scrollTop = form.scrollHeight;
    }
    return [...element.querySelectorAll('.game-seat-handle')].map(handle => {
      const rect = handle.getBoundingClientRect();
      return {
        label: handle.getAttribute('aria-label') ?? '',
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
      };
    });
  });
  const centerOf = (name: string) => {
    const center = centers.find(item => item.label.includes(name));
    if (center === undefined) {
      throw new Error(`seat handle not found: ${name}`);
    }
    return center;
  };
  const source = centerOf('玩家乙');
  const target = centerOf('玩家甲');
  await page.mouse.move(source.x, source.y);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 5 });
  await page.mouse.up();
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog).toBeHidden();

  // 玩家甲 stays the dealer, so the next dealer follows the new seat order:
  // a child win by 玩家丙 rotates east to the seat after the dealer.
  await expect(page.getByText('東1局 · 0本场 · 亲家 玩家甲')).toBeVisible();
  await page.getByRole('button', { name: '快速和了' }).click();
  const hand = page.getByRole('dialog', { name: '快速和了' });
  await hand
    .getByRole('group', { name: '和了者' })
    .getByRole('button', { name: '玩家丙' })
    .click();
  await hand
    .getByRole('group', { name: '放铳者' })
    .getByRole('button', { name: '玩家丁' })
    .click();
  await fillField(hand.getByLabel('番数'), '3');
  await fillField(hand.getByLabel('符数'), '30');
  await hand.getByRole('button', { name: '记录和了' }).click();
  await expect(page.getByText('東2局 · 0本场 · 亲家 玩家丙')).toBeVisible();

  expectNoPageErrors(errors);
});

test('corrects the preset of a table that already has entries', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  // A table stored with a wrong uma: the middle ranks pay +10k/-10k.
  await seedSessions(page, [
    {
      createdAt: 1,
      entries: [
        {
          createdAt: 2,
          deltas: {
            'seat-0': 3000,
            'seat-1': 3000,
            'seat-2': -3000,
            'seat-3': -3000,
          },
          id: 'entry-draw',
          kind: 'draw',
          label: '東1局 流局',
          potDelta: 0,
        },
      ],
      id: 'wrong-preset',
      name: '错设牌局',
      players: PLAYERS.map((name, seat) => ({
        id: `seat-${String(seat)}`,
        name,
      })),
      returnScore: 25000,
      rule: 'yonma',
      startScore: 25000,
      uma: [15, 10, -10, -15],
    },
  ]);
  await expectBoardRow(page, '玩家乙', [
    '2位',
    '玩家乙',
    '28,000',
    '+3,000',
    '+10,000',
    '+13,000',
  ]);

  await page.getByRole('button', { name: '牌局设置' }).click();
  const dialog = page.getByRole('dialog', { name: '牌局设置' });
  await expect(dialog.getByLabel('起手分数', { exact: true })).toHaveValue(
    '25000',
  );
  await expect(dialog.getByLabel('返点', { exact: true })).toHaveValue('25000');
  await expect(dialog.getByLabel('2位')).toHaveValue('10');
  await expect(dialog.getByLabel('3位')).toHaveValue('-10');

  await fillField(dialog.getByLabel('2位'), '5');
  await fillField(dialog.getByLabel('3位'), '-5');
  await expect(dialog.getByText(/返点与马点不平衡/)).toBeHidden();
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog).toBeHidden();

  // The log is untouched; only the uma column and the projection move.
  await expect(entryLog(page).getByRole('listitem')).toHaveCount(1);
  await expectBoardRows(page, [
    ['1位', '玩家甲', '28,000', '+3,000', '+15,000', '+18,000'],
    ['2位', '玩家乙', '28,000', '+3,000', '+5,000', '+8,000'],
    ['3位', '玩家丙', '22,000', '-3,000', '-5,000', '-8,000'],
    ['4位', '玩家丁', '22,000', '-3,000', '-15,000', '-18,000'],
  ]);

  // The rule is switchable, but with a live log the store keeps the old rule;
  // the dialog shows the stored rule as the active option.
  await page.getByRole('button', { name: '牌局设置' }).click();
  const ruleGroup = dialog.getByRole('group', { name: '规则' });
  await expect(ruleGroup).toBeVisible();
  await expect(ruleGroup.getByRole('button', { name: '四麻' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(dialog.getByLabel('4位')).toHaveValue('-15');
  await expect(
    dialog.getByRole('button', { name: /^拖动 .* 以调整座位顺序$/ }),
  ).toHaveCount(4);
  await ruleGroup.getByRole('button', { name: '三麻' }).click();
  await expect(dialog.getByLabel('3位')).toHaveValue('-15');
  await dialog.getByRole('button', { name: '保存' }).click();
  await expect(dialog).toContainText('该对局有 4 名玩家，切换规则需要 3 名');
  await dialog.getByRole('button', { name: '取消' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('四麻', { exact: true })).toBeVisible();

  expectNoPageErrors(errors);
});

test('fullscreen table faces each seat, shows seat diffs and declares riichi', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.setViewportSize({ height: 800, width: 1280 });
  await page.goto('./#/game');
  await createSession(page, { name: '全屏牌局', playerNames: PLAYERS });

  await page.getByRole('button', { exact: true, name: '全屏' }).click();
  const dialog = page.getByRole('dialog', { name: '全屏计分' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('group')).toHaveCount(4);
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.documentElement).overflow),
    )
    .toBe('hidden');

  const panelOf = (playerName: string) =>
    dialog.getByRole('group', { name: playerName });

  // Each seat sits on its own side, the side cards rotate into their strips,
  // and every card stays fully on screen, phone portrait included.
  const expectPlacements = async (): Promise<void> => {
    const { placements, viewport } = await dialog.evaluate(element => {
      const size = { height: window.innerHeight, width: window.innerWidth };
      const cards = [...element.querySelectorAll('.game-fs-panel')].map(
        panel => {
          const rect = panel.getBoundingClientRect();
          return {
            bottom: rect.y + rect.height,
            centerX: rect.x + rect.width / 2 - size.width / 2,
            centerY: rect.y + rect.height / 2 - size.height / 2,
            height: rect.height,
            left: rect.x,
            name: panel.getAttribute('aria-label') ?? '',
            right: rect.x + rect.width,
            top: rect.y,
            width: rect.width,
          };
        },
      );
      return { placements: cards, viewport: size };
    });
    const placementOf = (playerName: string) => {
      const placement = placements.find(item => item.name === playerName);
      if (placement === undefined) {
        throw new Error(`missing fullscreen panel: ${playerName}`);
      }
      return placement;
    };
    for (const placement of placements) {
      for (const [edge, value] of Object.entries({
        bottom: placement.bottom - viewport.height,
        left: -placement.left,
        right: placement.right - viewport.width,
        top: -placement.top,
      })) {
        expect(value, `${placement.name} ${edge} edge`).toBeLessThanOrEqual(0);
      }
    }
    const bottom = placementOf('玩家甲');
    expect(bottom.centerY).toBeGreaterThan(0);
    expect(bottom.width).toBeGreaterThan(bottom.height);
    const right = placementOf('玩家乙');
    expect(right.centerX).toBeGreaterThan(0);
    expect(right.height).toBeGreaterThan(right.width);
    const top = placementOf('玩家丙');
    expect(top.centerY).toBeLessThan(0);
    expect(top.width).toBeGreaterThan(top.height);
    const left = placementOf('玩家丁');
    expect(left.centerX).toBeLessThan(0);
    expect(left.height).toBeGreaterThan(left.width);
  };
  await expectPlacements();
  await page.setViewportSize({ height: 844, width: 390 });
  await expectPlacements();
  await page.setViewportSize({ height: 800, width: 1280 });

  // Every seat shows the other three under arrows pointing at their seats,
  // kamicha first, then the opposite seat, then the shimocha.
  const entryNamesOf = async (playerName: string): Promise<string[]> =>
    panelOf(playerName).evaluate(element =>
      [...element.querySelectorAll('.game-fs-diff-entry')].map(
        entry => entry.querySelector('.game-fs-diff-name')?.textContent ?? '',
      ),
    );
  const arrowsOf = async (playerName: string): Promise<string[]> =>
    panelOf(playerName).evaluate(element =>
      [...element.querySelectorAll('.game-fs-diff-arrow')].map(
        arrow =>
          [...arrow.classList].find(cls => cls.startsWith('i-lucide-')) ?? '',
      ),
    );
  expect(await entryNamesOf('玩家甲')).toEqual(['玩家丁', '玩家丙', '玩家乙']);
  expect(await arrowsOf('玩家甲')).toEqual([
    'i-lucide-arrow-left',
    'i-lucide-arrow-up',
    'i-lucide-arrow-right',
  ]);
  expect(await entryNamesOf('玩家乙')).toEqual(['玩家甲', '玩家丁', '玩家丙']);
  // A fresh table shows zero diffs on every seat.
  await expect(panelOf('玩家甲')).toContainText('玩家丁 0');
  await expect(panelOf('玩家乙')).toContainText('玩家甲 0');

  // Riichi stays inside the fullscreen mode and updates the seat score and the
  // diffs pointing at it.
  await panelOf('玩家乙').getByRole('button', { name: '立直' }).click();
  await expect(dialog).toBeVisible();
  await expect(panelOf('玩家乙')).toContainText('24,000');
  await expect(dialog).toContainText('供托 1');
  await expect(panelOf('玩家甲')).toContainText('玩家乙 +1,000');
  await expect(panelOf('玩家乙')).toContainText('玩家甲 -1,000');
  await expect(panelOf('玩家乙')).toContainText('玩家丙 -1,000');
  // A lead reads green and a deficit red.
  expect(
    await panelOf('玩家甲')
      .locator('.game-fs-diff-value--positive')
      .evaluate(element => getComputedStyle(element).color),
  ).toBe('rgb(127, 224, 168)');
  expect(
    await panelOf('玩家乙')
      .locator('.game-fs-diff-value--negative')
      .first()
      .evaluate(element => getComputedStyle(element).color),
  ).toBe('rgb(255, 157, 151)');

  // A press on the empty table centre leaves fullscreen and unlocks scroll.
  await page.mouse.click(640, 240);
  await expect(dialog).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(() => getComputedStyle(document.documentElement).overflow),
    )
    .not.toBe('hidden');
  await expect(page.getByText('供托 1')).toBeVisible();

  expectNoPageErrors(errors);
});

test('fullscreen sanma table marks and moves the unoccupied seat', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.setViewportSize({ height: 800, width: 1280 });
  await page.goto('./#/game');
  await createSession(page, {
    name: '三麻全屏',
    playerNames: ['玩家甲', '玩家乙', '玩家丙'],
    rule: 'sanma',
  });

  await page.getByRole('button', { exact: true, name: '全屏' }).click();
  const dialog = page.getByRole('dialog', { name: '全屏计分' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('group')).toHaveCount(3);

  // Seats and the empty north per side of the screen.
  const seatSides = async (): Promise<Record<string, string>> =>
    dialog.evaluate(element => {
      const { innerHeight: height, innerWidth: width } = window;
      const sideOf = (node: Element): string => {
        const rect = node.getBoundingClientRect();
        const x = rect.x + rect.width / 2 - width / 2;
        const y = rect.y + rect.height / 2 - height / 2;
        if (Math.abs(y) > Math.abs(x)) {
          return y > 0 ? 'bottom' : 'top';
        }
        return x > 0 ? 'right' : 'left';
      };
      const sides: Record<string, string> = {};
      for (const panel of element.querySelectorAll('.game-fs-panel')) {
        sides[panel.getAttribute('aria-label') ?? ''] = sideOf(panel);
      }
      const empty = element.querySelector('.game-fs-empty');
      if (empty !== null) {
        sides['北'] = sideOf(empty);
      }
      return sides;
    });

  // The unoccupied north sits opposite the dealer, between south and west.
  await expect(dialog.locator('.game-fs-empty')).toHaveText('北');
  // A 三麻 seat only has a kamicha and a shimocha to compare with.
  const entryNames = await dialog
    .getByRole('group', { name: '玩家甲' })
    .evaluate(element =>
      [...element.querySelectorAll('.game-fs-diff-entry')].map(
        entry => entry.querySelector('.game-fs-diff-name')?.textContent ?? '',
      ),
    );
  expect(entryNames).toEqual(['玩家丙', '玩家乙']);
  expect(await seatSides()).toEqual({
    北: 'top',
    玩家丙: 'left',
    玩家乙: 'right',
    玩家甲: 'bottom',
  });

  // Each turn of the layout moves the unoccupied edge and the seats with it.
  await dialog.getByRole('button', { name: '旋转座位' }).click();
  expect(await seatSides()).toEqual({
    北: 'left',
    玩家丙: 'bottom',
    玩家乙: 'top',
    玩家甲: 'right',
  });
  await dialog.getByRole('button', { name: '旋转座位' }).click();
  await dialog.getByRole('button', { name: '旋转座位' }).click();
  expect(await seatSides()).toEqual({
    北: 'right',
    玩家丙: 'top',
    玩家乙: 'bottom',
    玩家甲: 'left',
  });

  // Pressing the empty seat walks it one edge along the turn order, swapping
  // it with the one player it passes, and a full lap restores the layout.
  const emptySeat = dialog.locator('.game-fs-empty');
  await emptySeat.click();
  expect(await seatSides()).toEqual({
    北: 'top',
    玩家丙: 'right',
    玩家乙: 'bottom',
    玩家甲: 'left',
  });
  await emptySeat.click();
  expect(await seatSides()).toEqual({
    北: 'left',
    玩家丙: 'top',
    玩家乙: 'right',
    玩家甲: 'bottom',
  });
  await emptySeat.click();
  await emptySeat.click();
  expect(await seatSides()).toEqual({
    北: 'right',
    玩家丙: 'top',
    玩家乙: 'bottom',
    玩家甲: 'left',
  });

  // A press on the empty table centre leaves fullscreen.
  await page.mouse.click(640, 240);
  await expect(dialog).toBeHidden();

  expectNoPageErrors(errors);
});
