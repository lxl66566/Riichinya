import { expect, test, type Page } from '@playwright/test';

import {
  createSession,
  deleteEntry,
  entryLog,
  expectNoHorizontalOverflow,
  expectNoPageErrors,
  NAV_LABEL,
  standingsCard,
  watchPageErrors,
} from './helpers';

/** Phone viewport: the tab bar is the only navigation and cards replace tables. */
test.use({ viewport: { height: 640, width: 360 } });

const PLAYERS = ['玩家甲', '玩家乙', '玩家丙', '玩家丁'] as const;

async function expectTabBar(page: Page): Promise<void> {
  const tabbar = page.getByRole('navigation', { name: NAV_LABEL });
  await expect(tabbar).toBeVisible();
  await expect(tabbar.getByRole('link')).toHaveCount(4);
}

test('reference keeps its panels reachable at 360px', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/reference');
  await expectTabBar(page);

  // Only the active panel renders on a phone, behind the sub-nav buttons.
  await expect(
    page.getByRole('heading', { level: 2, name: '点数表' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: '符' }),
  ).toBeHidden();

  await page.getByRole('button', { name: '符' }).click();
  await expect(
    page.getByRole('heading', { level: 2, name: '符' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: '点数表' }),
  ).toBeHidden();

  await page.getByRole('button', { name: '点数表' }).click();
  await page.getByRole('button', { name: '庄' }).click();
  await expect(page.getByRole('button', { name: '庄' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // Each 役一覧 row keeps fourteen faces on one line, so nothing may scroll.
  await page.getByRole('button', { name: '役种表' }).click();
  expect(
    await page.getByRole('img', { name: '示例手牌' }).count(),
  ).toBeGreaterThan(20);

  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});

test('game records a hand with the card layout', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '手机牌局', playerNames: PLAYERS });

  await expect(page.getByRole('article')).toHaveCount(4);
  // The desktop table is swapped out instead of overflowing.
  await expect(page.getByRole('table')).toBeHidden();

  await page.getByRole('button', { name: '快速和了' }).click();
  await page
    .getByRole('dialog', { name: '快速和了' })
    .getByRole('button', { name: '记录和了' })
    .click();

  const card = standingsCard(page, '玩家甲');
  await expect(card).toContainText('1位');
  await expect(card).toContainText('30,800');
  await expect(card).toContainText('+20,800');
  await expect(entryLog(page).getByRole('listitem')).toHaveCount(1);

  // The card layout carries the same one-tap 立直 action as the table.
  await standingsCard(page, '玩家乙')
    .getByRole('button', { exact: true, name: '立直' })
    .click();
  await expect(page.getByText('供托 1')).toBeVisible();
  // 玩家乙 had discarded into the hand above, so the stick lands on 18,200.
  const paid = standingsCard(page, '玩家乙');
  await expect(paid).toContainText('4位');
  await expect(paid).toContainText('18,200');
  await expect(paid).toContainText('-21,800');

  await expectTabBar(page);
  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});

test('game keeps table settings and undo reachable in the card layout', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '手机设置', playerNames: PLAYERS });
  await expect(page.getByRole('article')).toHaveCount(4);

  // The session card carries the table dialog on the narrow layout too.
  await page.getByRole('button', { name: '牌局设置' }).click();
  const dialog = page.getByRole('dialog', { name: '牌局设置' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('2位')).toHaveValue('5');
  await dialog.getByRole('button', { name: '取消' }).click();
  await expect(dialog).toBeHidden();

  // Undo sits in the log header, which is the widest block of the card layout.
  await standingsCard(page, '玩家丁')
    .getByRole('button', { exact: true, name: '立直' })
    .click();
  await expect(page.getByText('供托 1')).toBeVisible();
  await expect(
    await deleteEntry(page, entryLog(page).getByRole('listitem')),
  ).toBeHidden();
  await expect(page.getByText('供托 0')).toBeVisible();
  await page.getByRole('button', { name: /^撤销删除/ }).click();
  await expect(page.getByText('供托 1')).toBeVisible();
  await expect(standingsCard(page, '玩家丁')).toContainText('-16,000');

  await expectTabBar(page);
  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});

test('calculator scores a hand at 360px', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');

  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await expectTabBar(page);

  // The shortcut sheet is a desktop affordance; phones have no shortcut keys.
  await expect(page.getByRole('button', { name: '? 快捷键' })).toBeHidden();

  // 123p 567p 234s 789m + 東 pair with 立直: 40符1翻 child ron 1300.
  await page.keyboard.type('123p567p234s789m11z');
  await page
    .getByRole('region', { name: '和了状况' })
    .getByRole('group', { name: '自风' })
    .getByRole('button', { name: '南' })
    .click();
  await page
    .getByRole('region', { name: '和了状况' })
    .getByRole('group', { name: '立直' })
    .getByRole('button', { exact: true, name: '立直' })
    .click();

  const result = page.getByRole('region', { name: '计算结果' });
  await expect(result).toContainText('1,300点');
  await expect(page.getByRole('region', { name: '役与宝牌' })).toContainText(
    '立直',
  );

  // The fu table is the widest block in the result card, expanded by default.
  await expect(result.getByRole('table')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});
