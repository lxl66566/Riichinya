import { expect, test, type Page } from '@playwright/test';

import {
  createSession,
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
  await page.getByRole('button', { name: '亲' }).click();
  await expect(page.getByRole('button', { name: '亲' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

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

test('language switch renders in the tab bar at 360px', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await expectTabBar(page);

  // The header switch is hidden on phones; the bar carries its own.
  const lang = page.getByRole('group', { name: '语言' });
  await expect(lang).toBeVisible();
  await lang.getByRole('button', { name: '日本語' }).click();
  await expect(page.getByRole('heading', { name: '対局記録' })).toBeVisible();

  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});

test('calculator scores a hand at 360px', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');

  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await expectTabBar(page);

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

  // The fu table is the widest block in the result card.
  await result.getByText('符明细').click();
  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});
