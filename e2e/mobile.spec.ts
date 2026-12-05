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

  await expectTabBar(page);
  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});

test('calculator page fits 360px', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');

  await expect(
    page.getByRole('heading', { level: 1, name: '点数计算' }),
  ).toBeVisible();
  await expectTabBar(page);
  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});
