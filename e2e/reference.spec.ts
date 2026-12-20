import { expect, test, type Locator, type Page } from '@playwright/test';

import { expectNoPageErrors, watchPageErrors } from './helpers';

async function openReference(page: Page): Promise<void> {
  await page.goto('./#/reference');
  await expect(
    page.getByRole('heading', { level: 2, name: '点数表' }),
  ).toBeVisible();
}

/** A section of the reference page, addressed by its visible heading. */
function panel(page: Page, heading: string): Locator {
  return page
    .locator('section')
    .filter({ has: page.getByRole('heading', { level: 2, name: heading }) });
}

/**
 * Cells of one 点数表 row: the 符 label followed by the 1翻…4翻 columns, so the
 * han cell sits at its own index and the han columns never shift per fu row.
 */
async function scoreRow(page: Page, fu: number): Promise<string[]> {
  const rows = await panel(page, '点数表')
    .getByRole('table')
    .first()
    .evaluate(table =>
      [...table.querySelectorAll('tbody tr')].map(row =>
        [...row.querySelectorAll('th, td')].map(cell =>
          cell.textContent.trim(),
        ),
      ),
    );
  const cells = rows.find(row => row[0] === String(fu));
  if (!cells) {
    throw new Error(`点数表 has no ${String(fu)}符 row`);
  }
  return cells;
}

/** Yaku rows carry no role; each example hand marks its row. */
function yakuRows(page: Page): Locator {
  return panel(page, '役种表').locator('article[data-yaku]');
}

test('renders every panel and keeps the known score cells', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await openReference(page);

  // Every panel renders on a wide screen; a phone shows one at a time.
  await expect(
    page.getByRole('heading', { level: 2, name: '点数表' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: '符' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { level: 2, name: '役种表' }),
  ).toBeVisible();
  // 三麻 differences are a data panel, not a table.
  await expect(
    page.getByRole('heading', { level: 2, name: '三麻差异' }),
  ).toBeVisible();
  await expect(page.getByText('108张（无2m-8m）')).toBeVisible();

  // Every row illustrates its yaku with a tile hand; 流局满贯 is a discard line.
  const riichiRow = panel(page, '役种表').locator('article[data-yaku="立直"]');
  await expect(riichiRow.locator('img.tile-face')).toHaveCount(14);
  const faceCounts = await yakuRows(page).evaluateAll(rows =>
    rows.map(row => row.querySelectorAll('img.tile-face').length),
  );
  expect(faceCounts.every(count => count > 0)).toBe(true);
  // 三槓子/四槓子 keep a fourth face per kan; 流局满贯 and 十三面 draw thirteen.
  expect(faceCounts.filter(count => count !== 14)).toHaveLength(4);

  // 子・ロン is the initial state: 30符3翻 pays 3900, 40符4翻 is capped at 満貫.
  expect((await scoreRow(page, 30))[3]).toBe('3900');
  expect((await scoreRow(page, 40))[4]).toBe('8000');

  await page.getByRole('button', { name: '庄' }).click();
  await expect(page.getByRole('button', { name: '庄' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect((await scoreRow(page, 30))[3]).toBe('5800');
  expect((await scoreRow(page, 40))[4]).toBe('12000');

  // 親ツモ pays one amount per payer, 子ツモ splits dealer and non-dealer shares.
  await page.getByRole('button', { name: '自摸' }).click();
  expect((await scoreRow(page, 30))[3]).toBe('2000');
  await page.getByRole('button', { name: '闲' }).click();
  expect((await scoreRow(page, 30))[3]).toBe('1000/2000');

  expectNoPageErrors(errors);
});

test('data tables follow the language switch', async ({ page }) => {
  const errors = watchPageErrors(page);
  await openReference(page);

  const languageTrigger = page.getByRole('button', { name: '语言' });
  await languageTrigger.click();
  // The menu opens on the current choice, arrows move through the options and
  // Escape closes it back onto the trigger.
  await expect(page.getByRole('menuitemradio', { name: '中文' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(
    page.getByRole('menuitemradio', { name: '日本語' }),
  ).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(languageTrigger).toBeFocused();
  await expect(page.getByRole('menu')).toHaveCount(0);

  await languageTrigger.click();
  await page.getByRole('menuitemradio', { name: '日本語' }).click();

  // The panel chrome was already Japanese; the catalog rows now follow it.
  await expect(
    page.getByRole('heading', { level: 2, name: '役一覧' }),
  ).toBeVisible();
  await expect(page.getByText('門前も副露も20符から数える')).toBeVisible();
  await expect(
    page.getByText('門前で聴牌を宣言し、1000点を供託する'),
  ).toBeVisible();
  await expect(page.getByText('门清听牌宣言，押1000点')).toHaveCount(0);

  // Back to Chinese for the steps after this spec within the same flow.
  await page.getByRole('button', { name: '言語' }).click();
  await page.getByRole('menuitemradio', { name: '中文' }).click();
  await expect(page.getByText('门清听牌宣言，押1000点')).toBeVisible();

  expectNoPageErrors(errors);
});

test('yaku filter narrows the table', async ({ page }) => {
  const errors = watchPageErrors(page);
  await openReference(page);

  const rows = yakuRows(page);
  const groups = panel(page, '役种表').getByRole('heading', { level: 3 });
  const unfiltered = await rows.count();
  expect(unfiltered).toBeGreaterThan(20);
  await expect(groups).toHaveCount(6);

  await panel(page, '役种表').getByRole('searchbox').fill('立直');

  await expect.poll(() => rows.count()).toBeLessThan(unfiltered);
  await expect(panel(page, '役种表').getByText('立直').first()).toBeVisible();
  await expect(panel(page, '役种表').getByText('清一色').first()).toBeHidden();
  // No 役满 row mentions 立直, so its heading disappears with the group.
  await expect(groups.filter({ hasText: '役满' })).toHaveCount(0);

  // Clearing the field brings the full catalog back.
  await panel(page, '役种表').getByRole('searchbox').fill('');
  await expect.poll(() => rows.count()).toBe(unfiltered);

  // A query without a match shows the empty state in the live region.
  await panel(page, '役种表').getByRole('searchbox').fill('不存在的役种');
  await expect(rows).toHaveCount(0);
  await expect(panel(page, '役种表').getByRole('status')).toHaveText(
    '没有匹配的役种',
  );

  expectNoPageErrors(errors);
});
