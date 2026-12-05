import { expect, test } from '@playwright/test';

test('app shell renders', async ({ page }) => {
  // `./` resolves against the base URL, which already carries the vite base path.
  await page.goto('./');

  await expect(page).toHaveTitle('麻将算点器');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    '麻将算点器',
  );
  await expect(page.locator('#root')).not.toBeEmpty();
});
