import { expect, test } from '@playwright/test';

import {
  createSession,
  entryLog,
  expectBoardRow,
  expectBoardRows,
  expectNoPageErrors,
  fillField,
  standingsRow,
  watchPageErrors,
} from './helpers';

const PLAYERS = ['玩家甲', '玩家乙', '玩家丙', '玩家丁'] as const;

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
      '改分',
    ];
  });
}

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

  // 玩家甲 wins as 子 by ロン off 玩家丙 with 亲家 玩家乙: 30符3翻 pays 3900.
  await page.getByRole('button', { name: '快速和了' }).click();
  const hand = page.getByRole('dialog', { name: '快速和了' });
  await hand
    .getByRole('group', { name: '亲家' })
    .getByRole('button', { name: '玩家乙' })
    .click();
  await hand
    .getByRole('group', { name: '放铳者' })
    .getByRole('button', { name: '玩家丙' })
    .click();
  await fillField(hand.getByLabel('番数'), '3');
  await fillField(hand.getByLabel('符数'), '30');
  await hand.getByRole('button', { name: '记录和了' }).click();

  const log = entryLog(page);
  await expect(log.getByRole('listitem')).toHaveCount(1);
  await expect(log.getByRole('listitem')).toContainText('東1局 ロン 30符3翻');
  await expect(log.getByRole('listitem')).toContainText('+3,900');
  // 返点差 = 点数 - 返点, 马点 from the 四麻 preset, 预计 = both applied.
  await expectBoardRow(page, '玩家甲', [
    '1位',
    '玩家甲',
    '28,900',
    '+3,900',
    '+15,000',
    '+18,900',
    '改分',
  ]);
  await expectBoardRow(page, '玩家丙', [
    '4位',
    '玩家丙',
    '21,100',
    '-3,900',
    '-15,000',
    '-18,900',
    '改分',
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
    '改分',
  ]);
  await expectBoardRow(page, '玩家甲', [
    '2位',
    '玩家甲',
    '28,900',
    '+3,900',
    '+5,000',
    '+8,900',
    '改分',
  ]);

  // Removing the hand leaves the unbalanced 修正 entry alone.
  await log
    .getByRole('listitem')
    .filter({ hasText: '和了' })
    .getByRole('button', { name: '删除' })
    .click();
  await expect(log.getByRole('listitem')).toHaveCount(1);
  await expect(log.getByRole('listitem')).toContainText('修正 · 玩家丁');
  await expectBoardRow(page, '玩家丁', [
    '1位',
    '玩家丁',
    '30,000',
    '+5,000',
    '+15,000',
    '+20,000',
    '改分',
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
    '改分',
  ]);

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
