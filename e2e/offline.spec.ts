import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectNoPageErrors, NAV_LABEL, watchPageErrors } from './helpers';

/**
 * 123p 567p 234s 789m + 東 pair, 単騎 on 東. Declared riichi as a child it is
 * 40符1翻 1300, the hand `e2e/calculator.spec.ts` scores for the same tiles.
 */
const RIICHI_KEYS = '123p567p234s789m11z';

/** Picks one option of a 和了状况 group, e.g. the riichi declaration. */
async function choose(
  page: Page,
  group: string,
  option: string,
): Promise<void> {
  await page
    .getByRole('region', { name: '和了状况' })
    .getByRole('group', { name: group })
    .getByRole('button', { exact: true, name: option })
    .click();
}

/**
 * Waits until the service worker controls the page. The first visit only
 * installs the worker, and a page loaded before that activation stays
 * uncontrolled, so the page is reloaded once it is active.
 */
async function expectControlled(page: Page): Promise<void> {
  await page.evaluate(() =>
    navigator.serviceWorker.ready.then(() => undefined),
  );
  await page.reload();
  await expect
    .poll(() =>
      page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    )
    .toBe(true);
}

function resultPanel(page: Page): Locator {
  return page.getByRole('region', { name: '计算结果' });
}

test('scores a hand after reloading offline', async ({ context, page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();

  await expectControlled(page);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();

  await page.keyboard.press('Delete');
  await page.keyboard.type(RIICHI_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');
  await expect(resultPanel(page)).toContainText('1,300点');

  expectNoPageErrors(errors);
});

test('game page renders offline', async ({ context, page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await expect(page.getByText('还没有对局')).toBeVisible();

  await expectControlled(page);

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByText('还没有对局')).toBeVisible();
  await expect(page.getByRole('navigation', { name: NAV_LABEL })).toBeVisible();

  expectNoPageErrors(errors);
});
