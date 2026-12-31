import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { expectNoPageErrors, watchPageErrors } from './helpers';

/** Served build id; rewriting it fakes a deploy the precache cannot deliver. */
const VERSION_JSON = resolve('dist/version.json');
/** Worker script; appending a comment makes the browser see a new build. */
const SW_JS = resolve('dist/sw.js');

const UPDATE_TEXT = '发现新版本';
const RELOAD_BUTTON = '刷新';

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

/** Runs one page-side update check; the hourly timer is far beyond a test. */
async function triggerUpdateCheck(page: Page): Promise<void> {
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
}

test('settings shows the id of the running build', async ({ page }) => {
  const deployed = JSON.parse(readFileSync(VERSION_JSON, 'utf8')) as {
    id: string;
  };
  await page.goto('./#/settings');
  await expect(page.getByText(`构建 ${deployed.id}`)).toBeVisible();
});

test('a foreign build id prompts and the reload drops the registration', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await expectControlled(page);

  const original = readFileSync(VERSION_JSON, 'utf8');
  try {
    writeFileSync(VERSION_JSON, JSON.stringify({ id: 'deployed-elsewhere' }));
    await triggerUpdateCheck(page);

    await expect(page.getByText(UPDATE_TEXT)).toBeVisible();
    await page.getByRole('button', { name: RELOAD_BUTTON }).click();

    // No waiting or installing worker exists, so the reload takes the escape
    // hatch: the registration is dropped and the reloaded page loads without
    // a controller. A plain reload would still be controlled by the old worker.
    await expect
      .poll(
        () =>
          page
            .evaluate(() => navigator.serviceWorker.controller === null)
            .catch(() => false),
        { timeout: 10_000 },
      )
      .toBe(true);
    await expect(page.getByText(UPDATE_TEXT)).toBeHidden();
  } finally {
    writeFileSync(VERSION_JSON, original);
  }

  expectNoPageErrors(errors);
});

test('a deployed worker parks and the reload activates it', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./');
  await expectControlled(page);

  const original = readFileSync(SW_JS, 'utf8');
  try {
    writeFileSync(SW_JS, `${original}\n/* e2e deploy */`);
    await triggerUpdateCheck(page);

    // The banner may appear before the worker finishes installing; the branch
    // under test needs the worker parked in the waiting state.
    await expect
      .poll(
        () =>
          page.evaluate(async () => {
            const registration =
              await navigator.serviceWorker.getRegistration();
            return registration?.waiting != null;
          }),
        { timeout: 10_000 },
      )
      .toBe(true);
    await expect(page.getByText(UPDATE_TEXT)).toBeVisible();
    await page.evaluate(() => {
      document.body.setAttribute('data-e2e-pre-update', '');
    });
    await page.getByRole('button', { name: RELOAD_BUTTON }).click();

    // skipWaiting hands control to the parked worker and the page reloads onto
    // it: the marker is gone and the reloaded page stays controlled, unlike the
    // escape-hatch branch above.
    await expect
      .poll(
        () =>
          page
            .evaluate(
              () =>
                !document.body.hasAttribute('data-e2e-pre-update') &&
                navigator.serviceWorker.controller !== null,
            )
            .catch(() => false),
        { timeout: 10_000 },
      )
      .toBe(true);
    await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
    await expect(page.getByText(UPDATE_TEXT)).toBeHidden();
  } finally {
    writeFileSync(SW_JS, original);
  }

  expectNoPageErrors(errors);
});
