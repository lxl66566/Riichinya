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
  { hash: '#/game', label: '对局记分', title: '对局记分 · Riichinya' },
  {
    hash: '#/reference',
    label: '役种与点数表',
    title: '役种与点数表 · Riichinya',
  },
  { hash: '#/settings', label: '设置', title: '设置 · Riichinya' },
  { hash: '#/calculator', label: '点数计算', title: 'Riichinya' },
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

  await expect(page).toHaveTitle('Riichinya');
  // The shell header carries the app title; calculator bodies have no page h1.
  await expect(
    page.getByRole('heading', { level: 1, name: 'Riichinya' }),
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

test('route change resets scroll and moves focus to main', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/reference');
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(0);

  const nav = page.getByRole('navigation', { name: NAV_LABEL });
  await nav.getByRole('link', { exact: true, name: '对局记分' }).click();
  await expect(page).toHaveURL(/#\/game$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator('main')).toBeFocused();
  expectNoPageErrors(errors);
});

test('settings links to the repository', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/settings');

  await expect(page.getByRole('link', { name: /GitHub 仓库/ })).toHaveAttribute(
    'href',
    'https://github.com/lxl66566/Riichinya',
  );

  expectNoPageErrors(errors);
});

test('built asset URLs stay relative', async ({ page }) => {
  await page.goto('./');

  const urls = await page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLScriptElement>('script[src]'),
      ...document.querySelectorAll<HTMLLinkElement>('link[href]'),
    ].map(
      element =>
        element.getAttribute('src') ?? element.getAttribute('href') ?? '',
    ),
  );

  // Absolute paths would pin the build to the site root; relative ones survive
  // a mount under any `/<repo>/` prefix.
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.filter(url => url.startsWith('/'))).toEqual([]);
});
