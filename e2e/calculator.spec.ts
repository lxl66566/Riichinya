import { expect, test, type Locator, type Page } from '@playwright/test';

import { HAND_DRAFT_STORAGE_NAME } from '../src/pages/calculator/input-state';
import { storageKey } from '../src/store/persistence';
import {
  createSession,
  entryLog,
  expectBoardRow,
  expectCentered,
  expectNoHorizontalOverflow,
  expectNoPageErrors,
  fillField,
  standingsRow,
  watchPageErrors,
} from './helpers';

/**
 * Hands are typed with the palette shortcuts: digits followed by the suit key
 * append a run, the fourteenth tile becomes the winning tile.
 *
 * Expected points below were cross-checked against `scoreHand` for exactly these
 * tile sets, so the spec fails if the engine or the result panel drifts.
 */

/** 123p 567p 234s 789m + 東 pair, 単騎 on 東. 40符1翻 child ron 1300. */
const RIICHI_KEYS = '123p567p234s789m11z';
/** 123p 567m 234s 23m 88s, ryanmen on 4m. 平和ツモ 20符2翻 400/700. */
const PINFU_KEYS = '123p567m234s23m88s4m';
/** 223344m 223344p 88s: 七対子 25符3翻 or 二盃口 40符4翻. */
const AMBIGUOUS_KEYS = '223344m223344p88s';

const PLAYERS = ['玩家甲', '玩家乙', '玩家丙', '玩家丁'] as const;

async function choose(
  page: Page,
  group: string,
  option: string,
): Promise<void> {
  await situationPanel(page)
    .getByRole('group', { name: group })
    .getByRole('button', { exact: true, name: option })
    .click();
}

/** Switches the 四麻/三麻 rule of the input panel. */
async function chooseRule(page: Page, rule: string): Promise<void> {
  await page
    .getByRole('region', { name: '手牌输入' })
    .getByRole('group', { name: '规则' })
    .getByRole('button', { name: rule })
    .click();
}

/** Clears the draft, types the tiles and waits for a scored result. */
async function enterHand(page: Page, keys: string): Promise<void> {
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await page.keyboard.press('Delete');
  await page.keyboard.type(keys);
  await expect(resultPanel(page)).toContainText('和了结果');
}

/** Fu rows of the breakdown as [项目, 符] pairs, in engine order. */
async function fuRows(page: Page): Promise<string[][]> {
  const fu = fuTable(page);
  return fu.evaluate(table =>
    [...table.querySelectorAll('tbody tr')].map(row =>
      [...row.querySelectorAll('td')].map(cell => cell.textContent.trim()),
    ),
  );
}

/** Fu breakdown table, expanded by default in the result rail. */
function fuTable(page: Page): Locator {
  return resultPanel(page).getByRole('table');
}

function resultPanel(page: Page): Locator {
  return page.getByRole('region', { name: '计算结果' });
}

/** Action bar of the current tile pick. */
function selectionBar(page: Page): Locator {
  return page.getByRole('group', { name: /^已选/ });
}

/** Picks tray tiles by name; a repeated name picks the next copy. */
async function selectTiles(
  page: Page,
  names: readonly string[],
): Promise<void> {
  const seen = new Map<string, number>();
  const clicks = names.map(name => {
    const hit = seen.get(name) ?? 0;
    seen.set(name, hit + 1);
    return tray(page).getByRole('button', { exact: true, name }).nth(hit);
  });
  // Sequential so a repeated tile name picks the next copy in the tray.
  await clicks.reduce<Promise<void>>(
    (previous, click) => previous.then(() => click.click()),
    Promise.resolve(),
  );
}

function situationPanel(page: Page): Locator {
  return page.getByRole('region', { name: '和了状况' });
}

/** The tile tray that holds the concealed hand, the win tile and melds. */
function tray(page: Page): Locator {
  return page.getByRole('group', { exact: true, name: '手牌' });
}

function yakuPanel(page: Page): Locator {
  return page.getByRole('region', { name: '役与宝牌' });
}

test('scores a pinfu tsumo with yaku and fu rows', async ({ page }) => {
  const errors = watchPageErrors(page);
  await enterHand(page, PINFU_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '和了方法', '自摸');

  const result = resultPanel(page);
  // Announcement is 親-子 per payer; the headline is the total receipt.
  await expect(result).toContainText('700-400');
  await expect(result).toContainText('1,500点');
  await expect(result).toContainText('20符 2翻');
  const shares = result.getByRole('list', { name: '支付明细' });
  await expect(
    shares.getByRole('listitem').filter({ hasText: '亲家' }),
  ).toContainText('2 倍');
  await expect(
    shares.getByRole('listitem').filter({ hasText: '闲家' }),
  ).toContainText('×2');

  const yaku = yakuPanel(page);
  await expect(yaku).toContainText('门前清自摸和');
  await expect(yaku).toContainText('平和');
  await expect(yaku).toContainText('合计 2 翻');
  await expect(result.getByRole('group', { name: /高点法/ })).toHaveCount(0);

  const fu = fuTable(page);
  await expect(fu.getByRole('row', { name: /副底/ })).toContainText('+20');
  await expect(fu.getByRole('row', { name: /合计/ })).toContainText('20符');

  // The breakdown starts expanded and collapses from its header.
  await result.getByText('符明细').click();
  await expect(fu).toBeHidden();
  await result.getByText('符明细').click();
  await expect(fu).toBeVisible();

  expectNoPageErrors(errors);
});

test('riichi hand tallies fu and reacts to a situation flag', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '南');

  // Ippatsu only shows once a riichi declaration is selected.
  const ippatsuChip = situationPanel(page).getByRole('button', {
    name: '一发',
  });
  await expect(ippatsuChip).toBeHidden();
  await choose(page, '立直', '立直');
  await expect(ippatsuChip).toBeVisible();

  const result = resultPanel(page);
  await expect(result).toContainText('1,300点');
  await expect(result).toContainText('40符 1翻');

  const yaku = yakuPanel(page);
  await expect(yaku).toContainText('役 1 翻 · 合计 1 翻');
  await expect(yaku).toContainText('立直');

  const fu = fuTable(page);
  await expect(fu.getByRole('row', { name: /副底/ })).toContainText('+20');
  await expect(fu.getByRole('row', { name: /役牌雀头/ })).toContainText('+2');
  await expect(fu.getByRole('row', { name: /单骑待/ })).toContainText('+2');
  await expect(fu.getByRole('row', { name: /门前荣和/ })).toContainText('+10');
  await expect(fu.getByRole('row', { name: /合计/ })).toContainText(
    '34 → 40符',
  );

  // 一发 adds one han: 40符2翻 pays 2600.
  await ippatsuChip.click();
  await expect(ippatsuChip).toHaveAttribute('aria-pressed', 'true');
  await expect(result).toContainText('2,600点');
  await expect(yaku).toContainText('役 2 翻 · 合计 2 翻');
  await expect(yaku).toContainText('一发');

  // Dropping riichi clears ippatsu and hides the chip again.
  await choose(page, '立直', '无');
  await expect(ippatsuChip).toBeHidden();
  await expect(result).toContainText('手牌没有役，不算和了');
  await expect(result).not.toContainText('完成 14 张手牌后自动计算。');

  await choose(page, '立直', '立直');
  await expect(ippatsuChip).toHaveAttribute('aria-pressed', 'false');

  expectNoPageErrors(errors);
});

test('locks riichi on an open hand', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await page.keyboard.press('Delete');
  await page.keyboard.type('555m555p777s999p11z');
  await selectTiles(page, ['五万', '五万', '五万']);
  await selectionBar(page).getByRole('button', { name: '碰' }).click();
  await expect(tray(page).getByRole('group', { name: /^碰/ })).toBeVisible();

  // An open meld rules out riichi, so only 无 stays selectable.
  const riichi = situationPanel(page).getByRole('group', { name: '立直' });
  await expect(
    riichi.getByRole('button', { exact: true, name: '立直' }),
  ).toBeDisabled();
  await expect(
    riichi.getByRole('button', { exact: true, name: '两立直' }),
  ).toBeDisabled();
  await expect(
    riichi.getByRole('button', { exact: true, name: '无' }),
  ).toBeEnabled();

  expectNoPageErrors(errors);
});

test('keeps ippatsu selectable after nuki kita', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await chooseRule(page, '三麻');
  await page.keyboard.type('123p567p234s67s99s8s');
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');

  const ippatsuChip = situationPanel(page).getByRole('button', {
    name: '一发',
  });
  await ippatsuChip.click();
  await expect(ippatsuChip).toHaveAttribute('aria-pressed', 'true');

  // Nuki kita before the riichi keeps ippatsu; the input does not track
  // whether a north was set aside inside the ippatsu window.
  const kita = situationPanel(page).getByRole('group', { name: '拔北' });
  await kita.getByRole('button', { name: '拔北 增加' }).click();
  await expect(ippatsuChip).toBeEnabled();
  await expect(ippatsuChip).toHaveAttribute('aria-pressed', 'true');
  await expect(yakuPanel(page)).toContainText('一发');

  // Switching the calculator rule persists with the draft across reloads.
  await page.reload();
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await expect(
    situationPanel(page).getByRole('group', { name: '拔北' }),
  ).toBeVisible();
  await expect(
    situationPanel(page).getByRole('button', { name: '一发' }),
  ).toHaveAttribute('aria-pressed', 'true');

  expectNoPageErrors(errors);
});

test('dora indicators add han and fill the dora chips', async ({ page }) => {
  const errors = watchPageErrors(page);
  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');
  await expect(yakuPanel(page)).toContainText('合计 1 翻');

  // 7m indicator makes the 8m in 789m a dora, one extra han on the same hand.
  await page.getByRole('button', { name: '添加表宝牌指示牌' }).click();
  const picker = page.getByRole('dialog', { name: '添加表宝牌指示牌' });
  await expect(picker).toBeVisible();
  await expect(picker).toHaveAttribute('aria-modal', 'false');
  // The non-modal picker focuses its first tile and arrows stay inside it.
  await expect(picker.getByRole('button', { name: '一万' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(picker.getByRole('button', { name: '二万' })).toBeFocused();
  await picker.getByRole('button', { name: '七万' }).click();
  await expect(picker).toBeVisible();
  await expect(
    page.getByRole('listitem', { name: '表宝牌 1 张' }),
  ).toBeVisible();

  // The picker stays open and keeps filling the next slot.
  await picker.getByRole('button', { name: '七万' }).click();
  await expect(
    page.getByRole('listitem', { name: '表宝牌 2 张' }),
  ).toBeVisible();
  // A click on empty space beside the row closes it; the triggers stay usable.
  const row = page.locator('[data-dora-row="ura"]');
  const rowBox = await row.boundingBox();
  await row.click({ position: { x: (rowBox?.width ?? 0) - 5, y: 5 } });
  await expect(picker).toBeHidden();

  await expect(resultPanel(page)).toContainText('5,200点');
  await expect(yakuPanel(page)).toContainText('役 1 翻 · 合计 3 翻');
  await expect(
    page.getByRole('listitem', { name: '表宝牌 2 张' }),
  ).toBeVisible();
  await expect(
    page.getByRole('listitem', { name: '里宝牌 0 张' }),
  ).toBeVisible();
  await expect(
    page.getByRole('listitem', { name: '赤宝牌 0 张' }),
  ).toBeVisible();
  await expect(page.getByRole('listitem', { name: /拔北宝牌/ })).toHaveCount(0);

  expectNoPageErrors(errors);
});

test('dora picker stays inside its card and closes with Escape', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.setViewportSize({ height: 800, width: 1280 });
  await enterHand(page, RIICHI_KEYS);
  await page.getByRole('button', { name: '添加表宝牌指示牌' }).click();
  const picker = page.getByRole('dialog', { name: '添加表宝牌指示牌' });
  await expect(picker).toBeVisible();
  await expect(picker).toContainText(
    '选择后保持打开，可继续选牌；完成后点关闭。',
  );
  await expect(picker.getByRole('button', { name: '关闭' })).toBeVisible();

  const boxes = await page.evaluate(() => {
    const rect = (element: Element | null) => {
      if (element === null) {
        return null;
      }
      const box = element.getBoundingClientRect();
      return {
        bottom: box.bottom,
        left: box.left,
        right: box.right,
        top: box.top,
      };
    };
    const dialog = document.querySelector('[role="dialog"]');
    return {
      dialog: rect(dialog),
      panel: rect(dialog?.closest('section') ?? null),
      result: rect(document.querySelector('section[aria-label="计算结果"]')),
    };
  });
  const dialog = boxes.dialog;
  const panel = boxes.panel;
  const result = boxes.result;
  if (dialog === null || panel === null || result === null) {
    throw new Error('the dora picker is not laid out');
  }
  expect(dialog.left).toBeGreaterThanOrEqual(panel.left - 0.5);
  expect(dialog.right).toBeLessThanOrEqual(panel.right + 0.5);
  expect(dialog.top).toBeGreaterThanOrEqual(panel.top - 0.5);
  expect(dialog.bottom).toBeLessThanOrEqual(panel.bottom + 0.5);
  expect(dialog.right).toBeLessThanOrEqual(result.left);
  expect(dialog.left).toBeGreaterThanOrEqual(0);
  expect(dialog.right).toBeLessThanOrEqual(1280);
  expect(dialog.top).toBeGreaterThanOrEqual(0);
  expect(dialog.bottom).toBeLessThanOrEqual(800);
  await expectNoHorizontalOverflow(page);

  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  expectNoPageErrors(errors);
});

test('hides fu details and the han summary for a yakuman hand', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await enterHand(page, '123m555z666z777z99p');

  const result = resultPanel(page);
  await expect(result).toContainText('役满');
  await expect(result.getByText('符明细')).toHaveCount(0);
  const yaku = yakuPanel(page);
  await expect(yaku).toContainText('大三元');
  await expect(yaku).not.toContainText('合计');
  await expect(
    page.getByRole('listitem', { name: '表宝牌 0 张' }),
  ).toBeVisible();

  expectNoPageErrors(errors);
});

test('switches between interpretations of the same hand', async ({ page }) => {
  const errors = watchPageErrors(page);
  await enterHand(page, AMBIGUOUS_KEYS);
  await choose(page, '自风', '南');

  const result = resultPanel(page);
  const picker = result.getByRole('group', { name: /高点法/ });
  await expect(picker).toBeVisible();
  await expect(result).toContainText('8,000点');
  await expect(result).not.toContainText('40符 4翻');
  await expect(yakuPanel(page)).toContainText('二杯口');

  // The 七対子 reading pays less; the selector drives the whole result rail.
  await picker.getByRole('button', { name: '#2' }).click();
  await expect(result).toContainText('3,200点');
  await expect(yakuPanel(page)).toContainText('七对子');
  await expect(result.getByRole('group', { name: /高点法/ })).toHaveAttribute(
    'aria-label',
    '高点法: 2/2',
  );

  // The apply dialog repeats the selected reading, not only the player deltas.
  await result.getByRole('button', { name: '记入牌局' }).click();
  const apply = page.getByRole('dialog', { name: '记入牌局' });
  await expect(apply).not.toContainText('记录读法');
  await expect(apply).toContainText('七对子');
  await expect(apply).toContainText('3,200点');
  await apply.getByRole('button', { name: '取消' }).click();
  await expect(apply).toBeHidden();

  expectNoPageErrors(errors);
});

test('merges interpretations with the same displayed outcome', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  // 11223344556677m yields six engine readings; four display the same 30符10翻
  // 倍满 outcome and collapse, while distinct fu/han readings stay selectable.
  await enterHand(page, '11223344556677m');

  const result = resultPanel(page);
  await expect(result).toContainText('24,000点');
  await expect(yakuPanel(page)).toContainText('七对子');
  const picker = result.getByRole('group', { name: /高点法/ });
  await expect(picker).toHaveAttribute('aria-label', '高点法: 1/3');
  await expect(picker.getByRole('button')).toHaveCount(3);
  await expect(picker.getByRole('button', { name: '#4' })).toHaveCount(0);

  await picker.getByRole('button', { name: '#2' }).click();
  await expect(picker).toHaveAttribute('aria-label', '高点法: 2/3');
  await expect(yakuPanel(page)).toContainText('平和');
  await expect(yakuPanel(page)).toContainText('合计 10 翻');
  await picker.getByRole('button', { name: '#3' }).click();
  await expect(picker).toHaveAttribute('aria-label', '高点法: 3/3');
  await expect(yakuPanel(page)).not.toContainText('平和');
  await expect(yakuPanel(page)).toContainText('合计 9 翻');

  expectNoPageErrors(errors);
});

test('updates yaku names after a live language switch', async ({ page }) => {
  const errors = watchPageErrors(page);
  await enterHand(page, PINFU_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '和了方法', '自摸');

  const zhYaku = yakuPanel(page);
  await expect(zhYaku).toContainText('门前清自摸和');

  // The header switch keeps the calculator mounted, so the yaku badges must
  // re-render without a remount.
  await page.getByRole('button', { name: '语言' }).click();
  await page.getByRole('menuitemradio', { name: '日本語' }).click();
  const jaYaku = page.getByRole('region', { name: '役とドラ' });
  await expect(jaYaku).toContainText('門前清自摸和');
  await expect(jaYaku).not.toContainText('门前清自摸和');

  // Back to Chinese for the steps after this spec within the same flow.
  await page.getByRole('button', { name: '言語' }).click();
  await page.getByRole('menuitemradio', { name: '中文' }).click();
  await expect(zhYaku).toContainText('门前清自摸和');

  expectNoPageErrors(errors);
});

test('records the scored hand into a session', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.setViewportSize({ height: 800, width: 1280 });
  await page.goto('./#/game');
  await createSession(page, { name: '计算牌局', playerNames: PLAYERS });

  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');
  // The 放铳 select is explicit; the default keeps the seat chosen before 自风.
  await situationPanel(page).getByLabel('放铳').selectOption('east');
  await expect(resultPanel(page)).toContainText('1,300点');

  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();
  const dialog = page.getByRole('dialog', { name: '记入牌局' });
  await expectCentered(dialog);
  await expect(dialog.getByLabel('对局')).toHaveValue(/.+/);
  await expect(dialog.getByLabel('和了者')).toHaveValue('south');
  // 南 wins 1300 from the 東 discarder, everyone else stays put.
  await expect(dialog).toContainText('东场 荣和 立直 40符 1翻 1,300点');
  await expect(dialog).toContainText('放铳者：东 玩家甲');
  await expect(dialog).toContainText('+1,300');
  await expect(dialog).toContainText('-1,300');
  // No stick taken, so the pot line stays put.
  await expect(dialog).toContainText('供托 0');
  await expect(dialog).not.toContainText('→');
  await dialog.getByRole('button', { name: '记入牌局' }).click();
  await expect(dialog).toBeHidden();
  const applyStatus = resultPanel(page).getByRole('status');
  await expect(applyStatus).toContainText('已记入「计算牌局」。');
  await expect(applyStatus).toBeInViewport({ ratio: 1 });

  await page.goto('./#/game');
  await expect(
    page.getByRole('heading', { level: 2, name: '计算牌局' }),
  ).toBeVisible();
  // A child win rotates the dealer to the next seat in the same write.
  await expect(page.getByText('東2局 · 0本场 · 亲家 玩家乙')).toBeVisible();
  await expect(entryLog(page).getByRole('listitem')).toContainText(
    '东1局 玩家乙 荣和 立直 40符 1翻 1,300点',
  );
  await expectBoardRow(page, '玩家乙', [
    '1位',
    '玩家乙',
    '26,300',
    '+1,300',
    '+15,000',
    '+16,300',
  ]);
  await expectBoardRow(page, '玩家甲', [
    '4位',
    '玩家甲',
    '23,700',
    '-1,300',
    '-15,000',
    '-16,300',
  ]);

  expectNoPageErrors(errors);
});

test('records a triple ron as one batch with a single round advance', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.setViewportSize({ height: 800, width: 1280 });
  await page.goto('./#/game');
  await createSession(page, { name: '多响牌局', playerNames: PLAYERS });

  // Winner 1: 乙 rons off 甲's discard.
  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');
  await situationPanel(page).getByLabel('放铳').selectOption('east');

  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();
  const dialog = page.getByRole('dialog', { name: '记入牌局' });
  await dialog.getByRole('button', { name: '暂存这一家' }).click();
  // The dialog flips to batch mode and holds the stashed hand. The open hand
  // is still 乙's, so the duplicate-winner check keeps the batch disabled
  // until a different winner is scored.
  await expect(dialog).toContainText('一炮多响暂存');
  await expect(dialog).toContainText('东场 玩家乙 荣和');
  await expect(dialog).toContainText('和了者重复：南。');
  const recordTogether = dialog.getByRole('button', {
    name: /一并记入（2 家和了）/,
  });
  await expect(recordTogether).toBeDisabled();
  await dialog.getByRole('button', { exact: true, name: '取消' }).click();
  await expect(dialog).toBeHidden();
  await expect(resultPanel(page).getByRole('status')).toContainText(
    '一炮多响暂存中',
  );

  // Winner 2: 丙 rons the same discard, and joins the stash too.
  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '西');
  await choose(page, '立直', '立直');
  await situationPanel(page).getByLabel('放铳').selectOption('east');

  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();
  const batch = page.getByRole('dialog', { name: '记入牌局' });
  await expect(batch).toContainText('东场 玩家乙 荣和');
  await batch.getByRole('button', { name: '暂存这一家' }).click();
  await expect(batch).toContainText('东场 玩家丙 荣和');
  await expect(batch).toContainText('和了者重复：西。');
  await expect(
    batch.getByRole('button', { name: /一并记入（3 家和了）/ }),
  ).toBeDisabled();
  await batch.getByRole('button', { exact: true, name: '取消' }).click();
  await expect(batch).toBeHidden();

  // Winner 3: 丁 rons the same discard and completes the batch.
  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '北');
  await choose(page, '立直', '立直');
  await situationPanel(page).getByLabel('放铳').selectOption('east');

  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();
  const triple = page.getByRole('dialog', { name: '记入牌局' });
  await expect(triple).toContainText('东场 荣和 立直 40符 1翻 1,300点');
  // 甲 pays all three receipts in one preview.
  await expect(triple).toContainText('-3,900');
  await expect(triple).toContainText('+1,300');
  await triple.getByRole('button', { name: /一并记入（3 家和了）/ }).click();
  await expect(triple).toBeHidden();
  const applyStatus = resultPanel(page).getByRole('status');
  await expect(applyStatus).toContainText('已记入「多响牌局」（3 家和了）。');
  await expect(applyStatus).not.toContainText('一炮多响暂存中');

  await page.goto('./#/game');
  await expect(
    page.getByRole('heading', { level: 2, name: '多响牌局' }),
  ).toBeVisible();
  // Three hands, one round advance: the dealer moves a single seat.
  await expect(page.getByText('東2局 · 0本场 · 亲家 玩家乙')).toBeVisible();
  await expect(
    entryLog(page).getByRole('listitem').filter({ hasText: '玩家乙 荣和' }),
  ).toHaveCount(1);
  await expect(
    entryLog(page).getByRole('listitem').filter({ hasText: '玩家丙 荣和' }),
  ).toHaveCount(1);
  await expect(
    entryLog(page).getByRole('listitem').filter({ hasText: '玩家丁 荣和' }),
  ).toHaveCount(1);
  await expect(entryLog(page)).toContainText(
    '东1局 玩家乙 荣和 立直 40符 1翻 1,300点',
  );
  await expect(entryLog(page)).toContainText(
    '东1局 玩家丙 荣和 立直 40符 1翻 1,300点',
  );
  await expect(entryLog(page)).toContainText(
    '东1局 玩家丁 荣和 立直 40符 1翻 1,300点',
  );
  // 乙, 丙 and 丁 all collect 1,300; 甲 pays the full 3,900.
  await expectBoardRow(page, '玩家乙', [
    '1位',
    '玩家乙',
    '26,300',
    '+1,300',
    '+15,000',
    '+16,300',
  ]);
  await expectBoardRow(page, '玩家丙', [
    '2位',
    '玩家丙',
    '26,300',
    '+1,300',
    '+5,000',
    '+6,300',
  ]);
  await expectBoardRow(page, '玩家丁', [
    '3位',
    '玩家丁',
    '26,300',
    '+1,300',
    '-5,000',
    '-3,700',
  ]);
  await expectBoardRow(page, '玩家甲', [
    '4位',
    '玩家甲',
    '21,100',
    '-3,900',
    '-15,000',
    '-18,900',
  ]);

  expectNoPageErrors(errors);
});

test('calculator prefills the active session tab state as defaults', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '第一桌', playerNames: PLAYERS });

  // First table: South round, two honba, one stick in the pot.
  await page.getByRole('button', { name: '调整局况' }).click();
  const roundDialog = page.getByRole('dialog', { name: '调整局况' });
  const honbaUp = roundDialog
    .getByRole('group', { name: '本场' })
    .getByRole('button', { name: '本场 增加' });
  await honbaUp.click();
  await honbaUp.click();
  await roundDialog
    .getByRole('group', { exact: true, name: '场风' })
    .getByRole('button', { name: '南' })
    .click();
  await roundDialog.getByRole('button', { name: '保存' }).click();
  await expect(roundDialog).toBeHidden();
  await expect(page.getByText('南1局 · 2本场')).toBeVisible();
  await standingsRow(page, '玩家乙')
    .getByRole('button', { name: '立直' })
    .click();
  await expect(page.getByText('供托 1')).toBeVisible();

  // A second table becomes active on creation; switching back selects the first.
  await createSession(page, { name: '第二桌', playerNames: PLAYERS });
  await expect(page.getByText('東1局 · 0本场')).toBeVisible();
  await page.getByRole('button', { name: '切换对局，当前「第二桌」' }).click();
  const picker = page.getByRole('dialog', { name: '对局列表' });
  await expect(picker).toBeVisible();
  await picker.getByRole('button', { name: '第一桌' }).click();
  await expect(picker).toBeHidden();
  await expect(page.getByText('南1局 · 2本场')).toBeVisible();

  // Same-document navigation keeps the selected tab as the current table.
  await page.locator('header').getByRole('link', { name: '点数计算' }).click();
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  const situation = situationPanel(page);
  await expect(
    situation
      .getByRole('group', { name: '场风' })
      .getByRole('button', { name: '南' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(
    situation.getByRole('group', { name: '本场' }).locator('.ui-stepper-value'),
  ).toHaveText('2');
  await expect(
    situation.getByRole('group', { name: '供托' }).locator('.ui-stepper-value'),
  ).toHaveText('1');

  // Defaults stay editable in the calculator.
  await choose(page, '场风', '东');
  await expect(
    situation
      .getByRole('group', { name: '场风' })
      .getByRole('button', { name: '东' }),
  ).toHaveAttribute('aria-pressed', 'true');

  expectNoPageErrors(errors);
});

test('records a hand to the rotated dealer seat', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '换庄牌局', playerNames: PLAYERS });
  await page.getByRole('button', { name: '调整局况' }).click();
  const roundDialog = page.getByRole('dialog', { name: '调整局况' });
  await roundDialog
    .getByRole('group', { name: '亲家' })
    .getByRole('button', { name: '玩家乙' })
    .click();
  await roundDialog
    .getByRole('group', { name: '局数' })
    .getByRole('button', { name: '局数 增加' })
    .click();
  await roundDialog.getByRole('button', { name: '保存' }).click();
  await expect(roundDialog).toBeHidden();
  await expect(page.getByText('東2局 · 0本场 · 亲家 玩家乙')).toBeVisible();

  await enterHand(page, RIICHI_KEYS);
  // 自风 东 is the dealer seat, now 玩家乙 after the rotation.
  await choose(page, '自风', '东');
  await choose(page, '立直', '立直');
  await situationPanel(page).getByLabel('放铳').selectOption('south');
  await expect(resultPanel(page)).toContainText('2,000点');

  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();
  const dialog = page.getByRole('dialog', { name: '记入牌局' });
  await expect(dialog.getByLabel('和了者')).toHaveValue('east');
  await expect(dialog).toContainText('放铳者：南 玩家丙');
  await expect(dialog).toContainText('+2,000');
  await expect(dialog).toContainText('-2,000');
  await dialog.getByRole('button', { name: '记入牌局' }).click();
  await expect(dialog).toBeHidden();
  await expect(resultPanel(page).getByRole('status')).toContainText(
    '已记入「换庄牌局」。',
  );

  await page.goto('./#/game');
  // The dealer win repeats the hand and adds a honba.
  await expect(page.getByText('東2局 · 1本场 · 亲家 玩家乙')).toBeVisible();
  await expectBoardRow(page, '玩家乙', [
    '1位',
    '玩家乙',
    '27,000',
    '+2,000',
    '+15,000',
    '+17,000',
  ]);
  await expectBoardRow(page, '玩家丙', [
    '4位',
    '玩家丙',
    '23,000',
    '-2,000',
    '-15,000',
    '-17,000',
  ]);

  // The record can be re-mapped to a child winner without re-entering the hand:
  // 40符1翻 pays 1300 instead of the dealer 2000.
  const log = entryLog(page);
  await log
    .getByRole('listitem')
    .filter({ hasText: '和了' })
    .getByRole('button', { name: '编辑' })
    .click();
  const edit = page.getByRole('dialog', { name: '编辑记录' });
  await expect(edit).toContainText(
    '计算器记录只修正和了者、放铳者与亲家；番符、役与供托保持不变。',
  );
  await edit
    .getByRole('group', { name: '亲家' })
    .getByRole('button', { name: '玩家丙' })
    .click();
  await expect(edit).toContainText('+1,300');
  await expect(edit).toContainText('-1,300');
  await edit.getByRole('button', { name: '保存' }).click();
  await expect(edit).toBeHidden();
  await expectBoardRow(page, '玩家乙', [
    '1位',
    '玩家乙',
    '26,300',
    '+1,300',
    '+15,000',
    '+16,300',
  ]);
  await expectBoardRow(page, '玩家丙', [
    '4位',
    '玩家丙',
    '23,700',
    '-1,300',
    '-15,000',
    '-16,300',
  ]);
  // Editing the entry leaves the advanced round state untouched.
  await expect(page.getByText('東2局 · 1本场 · 亲家 玩家乙')).toBeVisible();
  await expect(log.getByRole('listitem')).toContainText(
    '东2局 玩家乙 荣和 立直 40符 1翻 1,300点',
  );

  expectNoPageErrors(errors);
});

test('blocks a hand whose round wind differs from the table', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '南场牌局', playerNames: PLAYERS });
  await page.getByRole('button', { name: '调整局况' }).click();
  const roundDialog = page.getByRole('dialog', { name: '调整局况' });
  await roundDialog
    .getByRole('group', { exact: true, name: '场风' })
    .getByRole('button', { name: '南' })
    .click();
  await roundDialog.getByRole('button', { name: '保存' }).click();
  await expect(roundDialog).toBeHidden();

  await enterHand(page, RIICHI_KEYS);
  // The active table's round wind arrives as the calculator default.
  await expect(
    situationPanel(page)
      .getByRole('group', { name: '场风' })
      .getByRole('button', { name: '南' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');
  // Overriding the default by hand still hits the mismatch guard.
  await choose(page, '场风', '东');
  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();

  const dialog = page.getByRole('dialog', { name: '记入牌局' });
  await expect(dialog.getByRole('alert')).toContainText(
    '对局场风为南，计算器里是东。',
  );
  await expect(dialog.getByRole('button', { name: '记入牌局' })).toBeDisabled();

  expectNoPageErrors(errors);
});

test('records a hand that takes a stick from the pot', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '供托牌局', playerNames: PLAYERS });

  // 南 declares riichi first, which puts one stick into the pot.
  await standingsRow(page, '玩家乙')
    .getByRole('button', { name: '立直' })
    .click();
  await expect(page.getByText('供托 1')).toBeVisible();

  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');
  await situationPanel(page).getByLabel('放铳').selectOption('east');

  // The headline adds the stick the winner would lift out of the pot, which
  // the calculator already filled from the table's pot.
  await expect(resultPanel(page)).toContainText('2,300点');
  await expect(resultPanel(page)).toContainText('供托1 +1,000');

  // Editing the default back to 0 still trips the leftover guard.
  await situationPanel(page)
    .getByRole('group', { name: '供托' })
    .getByRole('button', { name: '供托 减少' })
    .click();
  await expect(resultPanel(page)).toContainText('1,300点');
  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();
  const blocked = page.getByRole('dialog', { name: '记入牌局' });
  await expect(blocked.getByRole('alert')).toContainText(
    '牌局还有 1000 点供托未取走，但计算器供托为 0。和了必须取走全部供托，请先修改计算器的供托。',
  );
  await expect(
    blocked.getByRole('button', { name: '记入牌局' }),
  ).toBeDisabled();
  await blocked.getByRole('button', { name: '取消' }).click();
  await expect(blocked).toBeHidden();

  await situationPanel(page)
    .getByRole('group', { name: '供托' })
    .getByRole('button', { name: '供托 增加' })
    .click();
  await expect(resultPanel(page)).toContainText('2,300点');

  // The session pot now covers the stick the winner takes out.
  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();
  const dialog = page.getByRole('dialog', { name: '记入牌局' });
  await expect(dialog).toContainText('供托 1,000 → 0');
  await expect(dialog).toContainText('牌局已记录立直：南 玩家乙');
  await expect(dialog).not.toContainText('补记立直');
  await dialog.getByRole('button', { name: '记入牌局' }).click();
  await expect(dialog).toBeHidden();
  await expect(resultPanel(page).getByRole('status')).toContainText(
    '已记入「供托牌局」。',
  );

  await page.goto('./#/game');
  await expect(page.getByText('供托 0')).toBeVisible();
  const log = entryLog(page);
  await expect(log.getByRole('listitem')).toHaveCount(2);
  // The receipt includes the 1000-point stick the winner lifts out of the pot.
  await expect(log.getByRole('listitem').first()).toContainText(
    '东1局 玩家乙 荣和 立直 40符 1翻 2,300点',
  );
  await expectBoardRow(page, '玩家乙', [
    '1位',
    '玩家乙',
    '26,300',
    '+1,300',
    '+15,000',
    '+16,300',
  ]);
  await expectBoardRow(page, '玩家甲', [
    '4位',
    '玩家甲',
    '23,700',
    '-1,300',
    '-15,000',
    '-16,300',
  ]);

  expectNoPageErrors(errors);
});

test('apply dialog asks for the riichi declarer when the pot is short', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '空供托', playerNames: PLAYERS });

  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');
  await situationPanel(page).getByLabel('放铳').selectOption('east');
  await situationPanel(page)
    .getByRole('group', { name: '供托' })
    .getByRole('button', { name: '供托 增加' })
    .click();

  // Nothing was declared yet and no declarer is chosen, so it cannot land.
  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();
  const dialog = page.getByRole('dialog', { name: '记入牌局' });
  await expect(dialog.getByLabel('立直者')).toHaveValue('');
  await expect(dialog.getByRole('alert')).toContainText(
    '供托不足：需要取走 1000 点，当前供托 0 点。请为立直棒选择立直者。',
  );
  await expect(dialog.getByRole('button', { name: '记入牌局' })).toBeDisabled();

  await dialog.getByLabel('立直者').selectOption('south');
  await expect(dialog).toContainText('补记立直：南 玩家乙');
  await expect(dialog.getByRole('button', { name: '记入牌局' })).toBeEnabled();
  await dialog.getByRole('button', { name: '取消' }).click();
  await expect(dialog).toBeHidden();

  expectNoPageErrors(errors);
});

test('records a riichi declarer that differs from the winner', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '补记立直', playerNames: PLAYERS });

  // 南 declared riichi and dealt into 东; the pot entry is still missing.
  await enterHand(page, '123p456m789s555z22s');
  await choose(page, '自风', '东');
  await situationPanel(page).getByLabel('放铳').selectOption('south');
  await situationPanel(page)
    .getByRole('group', { name: '供托' })
    .getByRole('button', { name: '供托 增加' })
    .click();
  await expect(resultPanel(page)).toContainText('3,000点');

  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();
  const dialog = page.getByRole('dialog', { name: '记入牌局' });
  await dialog.getByLabel('立直者').selectOption('south');
  await expect(dialog).toContainText('补记立直：南 玩家乙');
  await expect(dialog).toContainText('供托 0');
  await expect(dialog).not.toContainText('→');
  await expect(dialog).toContainText('+3,000');
  await expect(dialog).toContainText('-3,000');
  await dialog.getByRole('button', { name: '记入牌局' }).click();
  await expect(dialog).toBeHidden();
  await expect(resultPanel(page).getByRole('status')).toContainText(
    '已记入「补记立直」。',
  );

  await page.goto('./#/game');
  await expect(page.getByText('供托 0')).toBeVisible();
  const log = entryLog(page);
  await expect(log.getByRole('listitem')).toHaveCount(2);
  await expect(log.getByRole('listitem').first()).toContainText(
    '东1局 玩家甲 荣和',
  );
  await expect(log.getByRole('listitem').last()).toContainText('立直 · 玩家乙');
  await expectBoardRow(page, '玩家甲', [
    '1位',
    '玩家甲',
    '28,000',
    '+3,000',
    '+15,000',
    '+18,000',
  ]);
  await expectBoardRow(page, '玩家乙', [
    '4位',
    '玩家乙',
    '22,000',
    '-3,000',
    '-15,000',
    '-18,000',
  ]);

  // The riichi record stores its declarer, so the log follows a rename.
  await standingsRow(page, '玩家乙')
    .getByRole('button', { name: '改名' })
    .click();
  const rename = page.getByRole('dialog', { name: '重命名玩家' });
  await fillField(rename.getByLabel('玩家名称'), '梅');
  await rename.getByRole('button', { name: '保存' }).click();
  await expect(rename).toBeHidden();
  await expect(log.getByRole('listitem').last()).toContainText('立直 · 梅');

  expectNoPageErrors(errors);
});

test('apply dialog previews the pot after a declarer is chosen', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '供托预览', playerNames: PLAYERS });
  await standingsRow(page, '玩家乙')
    .getByRole('button', { name: '立直' })
    .click();
  await expect(page.getByText('供托 1')).toBeVisible();

  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');
  await situationPanel(page).getByLabel('放铳').selectOption('east');
  // The hand takes two sticks while the table holds one, so one declarer is missing.
  await situationPanel(page)
    .getByRole('group', { name: '供托' })
    .getByRole('button', { name: '供托 增加' })
    .click();

  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();
  const dialog = page.getByRole('dialog', { name: '记入牌局' });
  await expect(dialog.getByLabel('立直者')).toHaveValue('');
  await expect(dialog).toContainText('供托 1,000');
  await expect(dialog).not.toContainText('→');

  await dialog.getByLabel('立直者').selectOption('south');
  await expect(dialog).toContainText('补记立直：南 玩家乙');
  await expect(dialog).toContainText('供托 1,000 → 0');
  await expect(dialog.getByRole('button', { name: '记入牌局' })).toBeEnabled();
  await dialog.getByRole('button', { name: '取消' }).click();
  await expect(dialog).toBeHidden();

  expectNoPageErrors(errors);
});

test('apply dialog blocks a mismatched rule', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, {
    name: '三麻牌局',
    playerNames: ['三麻甲', '三麻乙', '三麻丙'],
    rule: 'sanma',
  });

  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');
  await resultPanel(page).getByRole('button', { name: '记入牌局' }).click();

  const dialog = page.getByRole('dialog', { name: '记入牌局' });
  await expect(dialog.getByRole('alert')).toContainText(
    '该对局为三麻，当前计算为四麻。',
  );
  await expect(dialog.getByRole('button', { name: '记入牌局' })).toBeDisabled();

  expectNoPageErrors(errors);
});

test('disables chi in sanma', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();

  await chooseRule(page, '三麻');
  await page.keyboard.press('Delete');
  await page.keyboard.type('123p');

  // Sanma has no 2m-8m, so the palette hides them instead of disabling them.
  const palette = page.getByRole('region', { name: '牌选择器' });
  await expect(palette.getByRole('button', { name: '一万' })).toBeEnabled();
  await expect(palette.getByRole('button', { name: '九万' })).toBeEnabled();
  await expect(palette.getByRole('button', { name: '二万' })).toHaveCount(0);
  await expect(palette.getByRole('button', { name: '八万' })).toHaveCount(0);

  await page.getByRole('button', { name: '添加表宝牌指示牌' }).click();
  const picker = page.getByRole('dialog', { name: '添加表宝牌指示牌' });
  await expect(picker).toBeVisible();
  await expect(picker.getByRole('button', { name: '九万' })).toBeEnabled();
  await expect(picker.getByRole('button', { name: '二万' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expect(
    page.getByRole('button', { name: '添加表宝牌指示牌' }),
  ).toBeFocused();

  await selectTiles(page, ['一筒', '二筒', '三筒']);

  const selection = selectionBar(page);
  await expect(selection.getByRole('button', { name: '吃' })).toBeDisabled();
  await expect(selection.getByRole('button', { name: '碰' })).toBeDisabled();
  await expect(selection).toContainText('三麻没有吃');

  expectNoPageErrors(errors);
});

test('keeps the palette in place while appending tiles', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  const input = page.getByRole('region', { name: '手牌输入' });
  await expect(input).toBeVisible();
  await page.keyboard.press('Delete');

  // An empty draft shows the empty hint without a red hand-size error.
  const result = resultPanel(page);
  await expect(result).toContainText('完成 14 张手牌后自动计算。');
  await expect(result).not.toContainText('和了需要');

  const palette = page.getByRole('region', { name: '牌选择器' });
  const before = await palette.boundingBox();
  if (before === null) {
    throw new Error('the palette is not laid out');
  }

  // The first tile turns the empty draft into a hand that does not add up; the
  // problem replaces the tray hint in the same row instead of adding one.
  await palette.getByRole('button', { exact: true, name: '一万' }).click();
  await expect(input).toContainText(
    '和了需要 14 张牌（杠按 3 张计），当前 1 张',
  );
  // An incomplete hand keeps the empty hint next to the problem.
  await expect(result).toContainText('完成 14 张手牌后自动计算。');
  await palette.getByRole('button', { exact: true, name: '二万' }).click();

  const after = await palette.boundingBox();
  expect(after?.y).toBe(before.y);

  expectNoPageErrors(errors);
});

test('arrow keys stay inside the focused control', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();

  const seatWind = situationPanel(page).getByRole('group', { name: '自风' });
  await seatWind.getByRole('button', { exact: true, name: '东' }).focus();
  await page.keyboard.press('ArrowRight');
  const south = seatWind.getByRole('button', { exact: true, name: '南' });
  await expect(south).toBeFocused();
  await expect(south).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowRight');
  const west = seatWind.getByRole('button', { exact: true, name: '西' });
  await expect(west).toBeFocused();
  await expect(west).toHaveAttribute('aria-pressed', 'true');

  // Stepper buttons keep their own focus instead of handing arrows to the palette.
  const increase = situationPanel(page)
    .getByRole('group', { name: '供托' })
    .getByRole('button', { name: '供托 增加' });
  await increase.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(increase).toBeFocused();

  expectNoPageErrors(errors);
});

test('types a stepper value directly', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  const stepper = situationPanel(page).getByRole('group', { name: '供托' });
  const valueButton = stepper.getByRole('button', {
    exact: true,
    name: '供托',
  });

  await valueButton.click();
  const input = stepper.getByRole('textbox', { name: '供托' });
  await expect(input).toBeFocused();
  await page.keyboard.type('12');
  await page.keyboard.press('Enter');
  await expect(stepper.locator('.ui-stepper-value')).toHaveText('12');

  // Out-of-range entries clamp; invalid ones keep the previous value.
  await valueButton.click();
  await page.keyboard.type('250');
  await page.keyboard.press('Enter');
  await expect(stepper.locator('.ui-stepper-value')).toHaveText('99');
  await valueButton.click();
  await page.keyboard.type('abc');
  await page.keyboard.press('Enter');
  await expect(stepper.locator('.ui-stepper-value')).toHaveText('99');

  // Escape discards the edit and returns focus to the value button.
  await valueButton.click();
  await page.keyboard.type('3');
  await page.keyboard.press('Escape');
  await expect(stepper.locator('.ui-stepper-value')).toHaveText('99');
  await expect(valueButton).toBeFocused();

  expectNoPageErrors(errors);
});

test('picks a tile range by dragging', async ({ page }) => {
  const errors = watchPageErrors(page);
  await enterHand(page, RIICHI_KEYS);

  const tiles = tray(page).getByRole('button');
  const from = await tiles.nth(0).boundingBox();
  const to = await tiles.nth(2).boundingBox();
  if (from === null || to === null) {
    throw new Error('tray tiles are not laid out');
  }
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 8,
  });
  await page.mouse.up();

  // The range survives the click that ends the drag, so it is still a chi.
  await expect(selectionBar(page)).toContainText('已选 3 张');
  await expect(tray(page).locator('[aria-pressed="true"]')).toHaveCount(3);
  await selectionBar(page).getByRole('button', { name: '吃' }).click();
  await expect(tray(page).getByRole('group', { name: /^吃/ })).toBeVisible();

  expectNoPageErrors(errors);
});

test('appends a run by swiping the palette', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await page.keyboard.press('Delete');

  const palette = page.getByRole('region', { name: '牌选择器' });
  const from = await palette
    .getByRole('button', { exact: true, name: '一万' })
    .boundingBox();
  const to = await palette
    .getByRole('button', { exact: true, name: '三万' })
    .boundingBox();
  if (from === null || to === null) {
    throw new Error('the palette is not laid out');
  }
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 8,
  });
  await page.mouse.up();

  // One swipe appends every face it crossed, the pressed one included.
  await expect(tray(page).getByRole('button')).toHaveCount(3);
  // The ghosts of the picked faces are dropped once they land.
  await expect(page.locator('.calc-tile--flying')).toHaveCount(0);

  expectNoPageErrors(errors);
});

test('fills the faces a fast palette swipe jumps over', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await page.keyboard.press('Delete');

  const palette = page.getByRole('region', { name: '牌选择器' });
  const from = await palette
    .getByRole('button', { exact: true, name: '一万' })
    .boundingBox();
  const to = await palette
    .getByRole('button', { exact: true, name: '五万' })
    .boundingBox();
  if (from === null || to === null) {
    throw new Error('the palette is not laid out');
  }
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  // One move event skips the faces between the endpoints.
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 1,
  });
  await page.mouse.up();

  await expect(tray(page).getByRole('button')).toHaveCount(5);

  expectNoPageErrors(errors);
});

test('ignores a vertical drag across the palette', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await page.keyboard.press('Delete');

  const palette = page.getByRole('region', { name: '牌选择器' });
  const from = await palette
    .getByRole('button', { exact: true, name: '一万' })
    .boundingBox();
  const to = await palette
    .getByRole('button', { exact: true, name: '一筒' })
    .boundingBox();
  if (from === null || to === null) {
    throw new Error('the palette is not laid out');
  }
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 8,
  });
  await page.mouse.up();

  // The gesture turns into a vertical drag, so no face reaches the tray.
  await expect(tray(page).getByRole('button')).toHaveCount(0);

  expectNoPageErrors(errors);
});

test('undoes a palette swipe as one step and redoes it', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await page.keyboard.press('Delete');

  const input = page.getByRole('region', { name: '手牌输入' });
  const undo = input.getByRole('button', { exact: true, name: '撤销' });
  const redo = input.getByRole('button', { exact: true, name: '重做' });
  await expect(undo).toBeDisabled();
  await expect(redo).toBeDisabled();

  const palette = page.getByRole('region', { name: '牌选择器' });
  const from = await palette
    .getByRole('button', { exact: true, name: '一万' })
    .boundingBox();
  const to = await palette
    .getByRole('button', { exact: true, name: '三万' })
    .boundingBox();
  if (from === null || to === null) {
    throw new Error('the palette is not laid out');
  }
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, {
    steps: 8,
  });
  await page.mouse.up();
  await expect(tray(page).getByRole('button')).toHaveCount(3);

  // The whole run is one history entry.
  await undo.click();
  await expect(tray(page).getByRole('button')).toHaveCount(0);
  await expect(undo).toBeDisabled();
  await expect(redo).toBeEnabled();

  await redo.click();
  await expect(tray(page).getByRole('button')).toHaveCount(3);

  // Ctrl+Z walks the same stack.
  await page.keyboard.press('Control+z');
  await expect(tray(page).getByRole('button')).toHaveCount(0);

  expectNoPageErrors(errors);
});

test('keeps undo history across route switches', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await page.keyboard.press('Delete');
  await page.keyboard.type('123m');

  const undo = page
    .getByRole('region', { name: '手牌输入' })
    .getByRole('button', { exact: true, name: '撤销' });
  const redo = page
    .getByRole('region', { name: '手牌输入' })
    .getByRole('button', { exact: true, name: '重做' });
  await expect(tray(page).getByRole('button')).toHaveCount(3);
  await undo.click();
  await expect(tray(page).getByRole('button')).toHaveCount(0);

  const nav = page.getByRole('navigation', { name: '主导航' }).first();
  await nav.getByRole('link', { name: '役种与点数表' }).click();
  await expect(
    page.getByRole('heading', { level: 2, name: '点数表' }),
  ).toBeVisible();
  await nav.getByRole('link', { name: '点数计算' }).click();
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();

  // The remounted page keeps both stacks; redo restores the dropped run.
  await expect(undo).toBeDisabled();
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect(tray(page).getByRole('button')).toHaveCount(3);

  expectNoPageErrors(errors);
});

test('shows the write-failure banner when the draft cannot be saved', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();

  // Let the mount write land before making only the draft key reject writes.
  await page.waitForTimeout(300);
  const draftKey = storageKey(HAND_DRAFT_STORAGE_NAME);
  await page.evaluate(key => {
    const original = Storage.prototype.setItem.bind(localStorage);
    Storage.prototype.setItem = function (name: string, value: string) {
      if (name === key && localStorage.getItem('block-draft') === '1') {
        throw new DOMException('quota exceeded', 'QuotaExceededError');
      }
      original(name, value);
    };
    original('block-draft', '1');
  }, draftKey);

  await page.keyboard.type('123m');
  const banner = page
    .getByRole('alert')
    .filter({ hasText: '用户数据未能保存到本地存储' });
  await expect(banner).toBeVisible();

  // A later successful draft write clears the banner.
  await page.evaluate(() => {
    localStorage.removeItem('block-draft');
  });
  await page.keyboard.type('4m');
  await expect(banner).toBeHidden();

  expectNoPageErrors(errors);
});

test('flips a five to red with the corner chip and keeps it', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');
  await expect(resultPanel(page)).toContainText('1,300点');

  // One 5p in 567p is picked and turned red from the selection bar.
  await selectTiles(page, ['五筒']);
  await selectionBar(page).getByRole('button', { name: '切换赤5' }).click();
  await expect(
    tray(page).getByRole('button', { name: '赤五筒' }),
  ).toBeVisible();
  await expect(
    page.getByRole('listitem', { name: '赤宝牌 1 张' }),
  ).toBeVisible();
  await expect(yakuPanel(page)).toContainText('役 1 翻 · 合计 2 翻');
  await expect(resultPanel(page)).toContainText('2,600点');

  // The draft survives a reload, red five included.
  await page.reload();
  await expect(
    tray(page).getByRole('button', { name: '赤五筒' }),
  ).toBeVisible();
  await expect(
    page.getByRole('listitem', { name: '赤宝牌 1 张' }),
  ).toBeVisible();
  await expect(resultPanel(page)).toContainText('2,600点');

  expectNoPageErrors(errors);
});

test('switches a winning five to red through the tray pick', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await enterHand(page, '123m123p123s46p11z5p');
  await choose(page, '自风', '南');
  await expect(page.getByText('选中5可切换赤5')).toBeVisible();
  await expect(
    page.getByRole('region', { name: '牌选择器' }).getByRole('button', {
      name: /赤/,
    }),
  ).toHaveCount(0);
  await expect(resultPanel(page)).toContainText('2,600点');

  // The winning tile picks like a concealed tile and offers the red switch.
  await tray(page).getByRole('button', { name: '和了牌 五筒' }).click();
  await expect(selectionBar(page)).toContainText('已选 1 张');
  await selectionBar(page).getByRole('button', { name: '切换赤5' }).click();
  await expect(
    tray(page).getByRole('button', { name: '和了牌 赤五筒' }),
  ).toBeVisible();
  await expect(
    page.getByRole('listitem', { name: '赤宝牌 1 张' }),
  ).toBeVisible();
  await expect(yakuPanel(page)).toContainText('合计 3 翻');
  await expect(resultPanel(page)).toContainText('5,200点');

  // A pick mixing concealed tiles with the winning tile offers no meld.
  await selectTiles(page, ['四筒', '六筒']);
  await tray(page).getByRole('button', { name: '和了牌 赤五筒' }).click();
  await expect(selectionBar(page)).toContainText('已选 3 张');
  await expect(
    selectionBar(page).getByRole('button', { name: '吃' }),
  ).toHaveCount(0);
  await expect(
    selectionBar(page).getByRole('button', { name: '碰' }),
  ).toHaveCount(0);

  // Removing the pick drops the concealed tiles and clears the winning tile.
  await selectionBar(page).getByRole('button', { name: '删除' }).click();
  await expect(tray(page).getByRole('button', { name: /^和了牌/ })).toHaveCount(
    0,
  );
  await expect(
    tray(page).getByRole('button', { name: '取消和了牌' }),
  ).toHaveCount(0);
  await expect(
    tray(page).getByRole('button', { exact: true, name: '四筒' }),
  ).toHaveCount(0);

  expectNoPageErrors(errors);
});

test('scores a pon hand with toitoi and three concealed triplets', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await enterHand(page, '');

  // A full hand is typed at once; picking the three 5m turns them into a pon.
  await page.keyboard.type('555m555p777s999p11z');
  await selectTiles(page, ['五万', '五万', '五万']);
  await selectionBar(page).getByRole('button', { name: '碰' }).click();
  await expect(tray(page).getByRole('group', { name: /^碰/ })).toBeVisible();

  await choose(page, '自风', '南');
  await situationPanel(page).getByLabel('放铳').selectOption('east');

  const result = resultPanel(page);
  await expect(result).toContainText('8,000点');
  await expect(yakuPanel(page)).toContainText('三暗刻');
  await expect(yakuPanel(page)).toContainText('对对和');
  expect(await fuRows(page)).toEqual([
    ['副底', '+20'],
    ['役牌雀头', '+2'],
    ['单骑待', '+2'],
    ['中张暗刻', '+4'],
    ['幺九暗刻', '+8'],
    ['中张暗刻', '+4'],
    ['中张明刻', '+2'],
  ]);
  await expect(result).toContainText('42 → 50符');

  expectNoPageErrors(errors);
});

test('scores sanma with a nuki dora and two payers', async ({ page }) => {
  const errors = watchPageErrors(page);
  await enterHand(page, '');
  await chooseRule(page, '三麻');

  // 123p 567p 234s 678s + 99s pair, ryanmen on 8s: 平和ツモ 20符2翻.
  await page.keyboard.type('123p567p234s67s99s8s');
  await choose(page, '自风', '南');
  await choose(page, '和了方法', '自摸');

  const result = resultPanel(page);
  // 三麻 pays one dealer share and one non-dealer share.
  await expect(result).toContainText('700-400');
  await expect(result).toContainText('1,100点');
  await expect(result).toContainText('亲家700');
  await expect(result).toContainText('闲家400');
  await expect(yakuPanel(page)).toContainText('合计 2 翻');

  // Each 抜き北 adds one dora without changing the hand.
  await situationPanel(page)
    .getByRole('group', { name: '拔北' })
    .getByRole('button', { name: '拔北 增加' })
    .click();
  await expect(result).toContainText('2,000点');
  await expect(result).toContainText('1,300-700');
  await expect(yakuPanel(page)).toContainText('合计 3 翻');
  await expect(
    page.getByRole('listitem', { name: '拔北宝牌 1 张' }),
  ).toBeVisible();

  expectNoPageErrors(errors);
});

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test('copies the plain-text result and opens the shortcut help', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.setViewportSize({ height: 800, width: 1280 });
  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');

  await resultPanel(page).getByRole('button', { name: '复制结果' }).click();
  const copyStatus = resultPanel(page).getByRole('status');
  await expect(copyStatus).toContainText('已复制结果');
  await expect(copyStatus).toBeInViewport({ ratio: 1 });
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  // The Windows clipboard stores CRLF for the plain-text flavour.
  expect(copied.replaceAll('\r\n', '\n')).toBe(
    [
      '荣和 1,300点',
      '受取 1,300点',
      '役: 立直 1翻',
      '40符 1翻',
      '符: 40符 (原始 34符)',
      '  副底 +20',
      '  役牌雀头 +2',
      '  单骑待 +2',
      '  门前荣和 +10',
      '宝牌: 表0 里0 赤0',
    ].join('\n'),
  );

  const help = page.getByRole('dialog', { name: '键盘快捷键' });
  // '?' toggles the sheet; Escape closes it.
  await page.keyboard.press('?');
  await expect(help).toBeVisible();
  await expect(help).toContainText('123m');
  await page.keyboard.press('Escape');
  await expect(help).toBeHidden();
  // The toolbar button opens the same sheet.
  await page.getByRole('button', { name: '? 快捷键' }).click();
  await expect(help).toBeVisible();
  await help.getByRole('button', { name: '关闭' }).click();
  await expect(help).toBeHidden();

  expectNoPageErrors(errors);
});

test('keeps the desktop result rail in document flow', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.setViewportSize({ height: 800, width: 1280 });
  await enterHand(page, RIICHI_KEYS);
  await choose(page, '自风', '南');
  await choose(page, '立直', '立直');

  const result = resultPanel(page);
  const rail = await result.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      maxHeight: style.maxHeight,
      overflowY: style.overflowY,
      position: style.position,
      scrollOverflow: element.scrollHeight - element.clientHeight,
    };
  });
  expect(rail.position).toBe('static');
  expect(rail.overflowY).toBe('visible');
  expect(rail.maxHeight).toBe('none');
  expect(rail.scrollOverflow).toBeLessThanOrEqual(1);

  // The page scroll reaches the headline, actions and status without clipping.
  const heading = result.getByRole('heading', { name: '和了结果' });
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await expect(heading).toBeInViewport({ ratio: 1 });
  const copy = result.getByRole('button', { name: '复制结果' });
  await copy.scrollIntoViewIfNeeded();
  await expect(copy).toBeInViewport({ ratio: 1 });
  await copy.click();
  const status = result.getByRole('status');
  await expect(status).toContainText('已复制结果');
  await expect(status).toBeInViewport({ ratio: 1 });
  const scrollY = await page.evaluate(() => window.scrollY);
  expect(scrollY).toBeGreaterThan(0);
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeInViewport({ ratio: 1 });

  expectNoPageErrors(errors);
});
