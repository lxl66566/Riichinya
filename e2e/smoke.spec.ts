import { expect, test } from '@playwright/test';

test('app shell renders', async ({ page }) => {
  // `./` resolves against the base URL, which already carries the vite base path.
  await page.goto('./');

  await expect(page).toHaveTitle('麻将算点器');
  // The shell and the page both render an h1, so the shell one is picked by name.
  await expect(
    page.getByRole('heading', { level: 1, name: '麻将算点器' }),
  ).toBeVisible();
  await expect(page.locator('#root')).not.toBeEmpty();
});

test('settings tab opens the settings page', async ({ page }) => {
  await page.goto('./');

  await page.getByRole('link', { name: '设置' }).click();

  await expect(page).toHaveURL(/#\/settings$/);
  await expect(
    page.getByRole('heading', { level: 2, name: '数据管理' }),
  ).toBeVisible();
});
