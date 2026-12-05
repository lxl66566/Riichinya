import { expect, test } from '@playwright/test';

import { expectNoPageErrors, watchPageErrors } from './helpers';

/**
 * Dark scheme and print sheet. The tokens in `src/styles/theme.css` are the only
 * colour source, so asserting them catches a card that kept a hard-coded light
 * surface.
 */
const DARK_SURFACE = 'rgb(19, 22, 25)'; // --surface #131619
const DARK_RAISED = 'rgb(28, 32, 37)'; // --surface-raised #1c2025
const DARK_MANGAN = 'rgb(22, 38, 61)'; // --limit-mangan-bg #16263d

test.use({ colorScheme: 'dark' });

test('dark scheme repaints the reference tables', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/reference');
  await expect(
    page.getByRole('heading', { level: 2, name: '点数表' }),
  ).toBeVisible();

  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe(DARK_SURFACE);
  // The 点数表 ramp moves to the dark token instead of a light cell.
  expect(
    await page
      .locator('.ui-limit--mangan')
      .first()
      .evaluate(cell => getComputedStyle(cell).backgroundColor),
  ).toBe(DARK_MANGAN);

  expectNoPageErrors(errors);
});

test('dark scheme repaints the calculator cards', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(
    page.getByRole('heading', { level: 1, name: '点数计算' }),
  ).toBeVisible();
  await page.keyboard.type('123p567p234s789m11z');
  const situation = page.getByRole('region', { name: '和了状况' });
  await situation
    .getByRole('group', { name: '自风' })
    .getByRole('button', { name: '南' })
    .click();
  await situation
    .getByRole('group', { name: '立直' })
    .getByRole('button', { exact: true, name: '立直' })
    .click();
  await expect(page.getByRole('region', { name: '计算结果' })).toContainText(
    '1,300',
  );

  expect(
    await page.evaluate(() => getComputedStyle(document.body).backgroundColor),
  ).toBe(DARK_SURFACE);
  // The result card frame and the input cards use the raised surface.
  expect(
    await page
      .locator('.calc-card')
      .first()
      .evaluate(card => getComputedStyle(card).backgroundColor),
  ).toBe(DARK_RAISED);

  expectNoPageErrors(errors);
});

test('print sheet keeps every panel and drops the shell', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/reference');
  await expect(
    page.getByRole('heading', { level: 2, name: '点数表' }),
  ).toBeVisible();
  await page.emulateMedia({ media: 'print' });

  // The caption replaces the interactive filters on paper.
  await expect(page.getByText('点数表（子・荣和）')).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: '参考页分区' }),
  ).toBeHidden();
  await expect(page.getByRole('navigation', { name: '主导航' })).toBeHidden();
  // Print renders every panel, not only the activated one.
  await expect(
    page.getByRole('heading', { level: 2, name: '符' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: '役种表' }),
  ).toBeVisible();

  expectNoPageErrors(errors);
});
