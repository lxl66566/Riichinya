import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  expectNoPageErrors,
  NAV_LABEL,
  runInOrder,
  watchPageErrors,
} from './helpers';

/** Hash, nav label and document title of every route in navigation order. */
interface ShellRoute {
  hash: string;
  label: string;
  title: string;
}

const ROUTES: readonly ShellRoute[] = [
  { hash: '#/game', label: '对局记分', title: '对局记分 · 麻将算点器' },
  {
    hash: '#/reference',
    label: '役种与点数表',
    title: '役种与点数表 · 麻将算点器',
  },
  { hash: '#/settings', label: '设置', title: '设置 · 麻将算点器' },
  { hash: '#/calculator', label: '点数计算', title: '麻将算点器' },
];

/** Follows one shell nav entry and checks the route it produced. */
async function visit(
  page: Page,
  route: ShellRoute,
  nav: Locator,
): Promise<void> {
  const link = nav.getByRole('link', { exact: true, name: route.label });
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${route.hash}$`));
  await expect(page).toHaveTitle(route.title);
  // The active entry is marked for assistive tech; one nav renders per viewport.
  await expect(link).toHaveAttribute('aria-current', 'page');
}

test('app shell renders', async ({ page }) => {
  const errors = watchPageErrors(page);

  // `./` resolves against the base URL, which already carries the vite base path.
  await page.goto('./');

  await expect(page).toHaveTitle('麻将算点器');
  // The shell and the page both render an h1, so the shell one is picked by name.
  await expect(
    page.getByRole('heading', { level: 1, name: '麻将算点器' }),
  ).toBeVisible();
  await expect(page.getByRole('navigation', { name: NAV_LABEL })).toBeVisible();
  await expect(page.locator('#root')).not.toBeEmpty();
  expectNoPageErrors(errors);
});

test('nav links switch routes and titles', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./');

  // Page bodies repeat the route names as links, so the nav landmark is scoped.
  const nav = page.getByRole('navigation', { name: NAV_LABEL });

  await runInOrder(ROUTES.map(route => () => visit(page, route, nav)));

  expectNoPageErrors(errors);
});
