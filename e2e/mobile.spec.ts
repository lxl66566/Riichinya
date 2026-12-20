import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  createSession,
  deleteEntry,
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

/**
 * Drags across the tray with a real touch pointer. Touch capture retargets
 * pointerenter, so this is the only way the tap-to-range pick regresses here.
 */
async function touchDrag(
  page: Page,
  from: Locator,
  to: Locator,
): Promise<void> {
  const start = await from.boundingBox();
  const end = await to.boundingBox();
  if (start === null || end === null) {
    throw new Error('drag ends are not laid out');
  }
  const x0 = start.x + start.width / 2;
  const y0 = start.y + start.height / 2;
  const x1 = end.x + end.width / 2;
  const y1 = end.y + end.height / 2;
  const client = await page.context().newCDPSession(page);
  await client.send('Input.dispatchTouchEvent', {
    touchPoints: [{ x: x0, y: y0 }],
    type: 'touchStart',
  });
  const moves = Array.from({ length: 8 }, (_, offset) => {
    const ratio = (offset + 1) / 8;
    return { x: x0 + (x1 - x0) * ratio, y: y0 + (y1 - y0) * ratio };
  });
  await moves.reduce<Promise<unknown>>(
    (previous, point) =>
      previous.then(() =>
        client.send('Input.dispatchTouchEvent', {
          touchPoints: [point],
          type: 'touchMove',
        }),
      ),
    Promise.resolve(),
  );
  await client.send('Input.dispatchTouchEvent', {
    touchPoints: [],
    type: 'touchEnd',
  });
  await client.detach();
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
  await page.getByRole('button', { name: '庄' }).click();
  await expect(page.getByRole('button', { name: '庄' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // Each 役一覧 row keeps fourteen faces on one line, so nothing may scroll.
  await page.getByRole('button', { name: '役种表' }).click();
  expect(
    await page.getByRole('img', { name: '示例手牌' }).count(),
  ).toBeGreaterThan(20);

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

  // The card layout carries the same one-tap 立直 action as the table.
  await standingsCard(page, '玩家乙')
    .getByRole('button', { exact: true, name: '立直' })
    .click();
  await expect(page.getByText('供托 1')).toBeVisible();
  // 玩家乙 had discarded into the hand above, so the stick lands on 18,200.
  const paid = standingsCard(page, '玩家乙');
  await expect(paid).toContainText('4位');
  await expect(paid).toContainText('18,200');
  await expect(paid).toContainText('-21,800');

  await expectTabBar(page);
  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});

test('game keeps table settings and undo reachable in the card layout', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '手机设置', playerNames: PLAYERS });
  await expect(page.getByRole('article')).toHaveCount(4);

  // The session card carries the table dialog on the narrow layout too.
  await page.getByRole('button', { name: '牌局设置' }).click();
  const dialog = page.getByRole('dialog', { name: '牌局设置' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('2位')).toHaveValue('5');
  await dialog.getByRole('button', { name: '取消' }).click();
  await expect(dialog).toBeHidden();

  // Undo sits in the log header, which is the widest block of the card layout.
  await standingsCard(page, '玩家丁')
    .getByRole('button', { exact: true, name: '立直' })
    .click();
  await expect(page.getByText('供托 1')).toBeVisible();
  await expect(
    await deleteEntry(page, entryLog(page).getByRole('listitem')),
  ).toBeHidden();
  await expect(page.getByText('供托 0')).toBeVisible();
  await page.getByRole('button', { name: /^撤销删除/ }).click();
  await expect(page.getByText('供托 1')).toBeVisible();
  await expect(standingsCard(page, '玩家丁')).toContainText('-16,000');

  await expectTabBar(page);
  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});

test('calculator scores a hand at 360px', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/calculator');

  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await expectTabBar(page);

  // The shortcut sheet is a desktop affordance; phones have no shortcut keys.
  await expect(page.getByRole('button', { name: '? 快捷键' })).toBeHidden();

  // 123p 567p 234s 789m + 東 pair with 立直: 40符1翻 child ron 1300.
  await page.keyboard.type('123p567p234s789m11z');
  await page
    .getByRole('region', { name: '和了状况' })
    .getByRole('group', { name: '自风' })
    .getByRole('button', { name: '南' })
    .click();
  await page
    .getByRole('region', { name: '和了状况' })
    .getByRole('group', { name: '立直' })
    .getByRole('button', { exact: true, name: '立直' })
    .click();

  const result = page.getByRole('region', { name: '计算结果' });
  await expect(result).toContainText('1,300点');
  await expect(page.getByRole('region', { name: '役与宝牌' })).toContainText(
    '立直',
  );

  // The fu table is the widest block in the result card, expanded by default.
  await expect(result.getByRole('table')).toBeVisible();
  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});

test.describe('touch drag', () => {
  test.use({ hasTouch: true });

  test('calculator scrolls the page on a vertical tray touch drag', async ({
    page,
  }) => {
    const errors = watchPageErrors(page);
    await page.goto('./#/calculator');
    await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
    await page.keyboard.type('123p456m789s555z22s');

    const tray = page.getByRole('group', { exact: true, name: '手牌' });
    expect(
      await tray.evaluate(node => getComputedStyle(node).touchAction),
    ).toBe('pan-y pinch-zoom');
    const start = await tray
      .getByRole('button', { name: '一筒' })
      .boundingBox();
    if (start === null) {
      throw new Error('the tray is not laid out');
    }
    const x = start.x + start.width / 2;
    const y = start.y + start.height / 2;
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', {
      touchPoints: [{ x, y }],
      type: 'touchStart',
    });
    const moves = Array.from({ length: 10 }, (_, offset) => ({
      x,
      y: y - (offset + 1) * 18,
    }));
    await moves.reduce<Promise<unknown>>(
      (previous, point) =>
        previous.then(() =>
          client.send('Input.dispatchTouchEvent', {
            touchPoints: [point],
            type: 'touchMove',
          }),
        ),
      Promise.resolve(),
    );
    await client.send('Input.dispatchTouchEvent', {
      touchPoints: [],
      type: 'touchEnd',
    });
    await client.detach();

    // Vertical travel belongs to the browser's scroll handling, not a tile pick.
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
    await expect(page.getByRole('group', { name: /^已选/ })).toHaveCount(0);
    await expect(tray.locator('[aria-pressed="true"]')).toHaveCount(0);

    await expectNoHorizontalOverflow(page);
    expectNoPageErrors(errors);
  });

  test('calculator clear actions keep full hit areas without overlap', async ({
    page,
  }) => {
    const errors = watchPageErrors(page);
    await page.goto('./#/calculator');
    await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
    await page.keyboard.press('Delete');
    await page.keyboard.type('123p567p234s789m11z');

    const target = await page.evaluate(() =>
      Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
          '--touch-target',
        ),
      ),
    );
    expect(target).toBeGreaterThanOrEqual(36);
    const hitBox = async (locator: Locator) => {
      const box = await locator.boundingBox();
      if (box === null) {
        throw new Error('the control is not laid out');
      }
      expect(box.width).toBeGreaterThanOrEqual(target);
      expect(box.height).toBeGreaterThanOrEqual(target);
      return box;
    };

    // Winning-tile clear button.
    await hitBox(page.getByRole('button', { name: '取消和了牌' }));

    // Meld remove button, built from the first run.
    const tray = page.getByRole('group', { exact: true, name: '手牌' });
    await tray.getByRole('button', { exact: true, name: '一筒' }).click();
    await tray.getByRole('button', { exact: true, name: '二筒' }).click();
    await tray.getByRole('button', { exact: true, name: '三筒' }).click();
    await page
      .getByRole('group', { name: /^已选/ })
      .getByRole('button', { name: '吃' })
      .click();
    await hitBox(tray.getByRole('button', { name: '吃 删除' }));

    // Dora picker close button and the row's swap/remove pair.
    await page.getByRole('button', { name: '添加表宝牌指示牌' }).click();
    const picker = page.getByRole('dialog', { name: '添加表宝牌指示牌' });
    await hitBox(picker.getByRole('button', { name: '关闭' }));
    await picker.getByRole('button', { name: '一万' }).click();
    await picker.getByRole('button', { name: '关闭' }).click();
    await expect(picker).toBeHidden();

    const swap = await page
      .getByRole('button', { name: '更换表宝牌指示牌' })
      .boundingBox();
    if (swap === null) {
      throw new Error('the swap button is not laid out');
    }
    const remove = await hitBox(
      page.getByRole('button', { name: '删除指示牌' }),
    );
    // The remove hit area starts after the swap button ends instead of
    // covering its right edge with an overflowing pseudo-element.
    expect(remove.x).toBeGreaterThanOrEqual(swap.x + swap.width - 0.5);

    await expectNoHorizontalOverflow(page);
    expectNoPageErrors(errors);
  });

  test('calculator picks a tile range by touch drag', async ({ page }) => {
    const errors = watchPageErrors(page);
    await page.goto('./#/calculator');
    await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
    await page.keyboard.type('123p');

    const tray = page.getByRole('group', { exact: true, name: '手牌' });
    await touchDrag(
      page,
      tray.getByRole('button', { name: '一筒' }),
      tray.getByRole('button', { name: '三筒' }),
    );

    const selection = page.getByRole('group', { name: /^已选/ });
    await expect(selection).toContainText('已选 3 张');
    await expect(tray.locator('[aria-pressed="true"]')).toHaveCount(3);
    await selection.getByRole('button', { name: '吃' }).click();
    await expect(tray.getByRole('group', { name: /^吃/ })).toBeVisible();

    await expectNoHorizontalOverflow(page);
    expectNoPageErrors(errors);
  });

  test('calculator toggles one tile on a drifting touch tap', async ({
    page,
  }) => {
    const errors = watchPageErrors(page);
    await page.goto('./#/calculator');
    await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
    await page.keyboard.type('123p');

    const tray = page.getByRole('group', { exact: true, name: '手牌' });
    const start = await tray
      .getByRole('button', { name: '一筒' })
      .boundingBox();
    if (start === null) {
      throw new Error('the tray tile is not laid out');
    }
    // Drift inside the tile far enough to suppress the browser click.
    const x0 = start.x + start.width / 2;
    const y0 = start.y + start.height / 2;
    const x1 = start.x + start.width - 2;
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', {
      touchPoints: [{ x: x0, y: y0 }],
      type: 'touchStart',
    });
    await client.send('Input.dispatchTouchEvent', {
      touchPoints: [{ x: (x0 + x1) / 2, y: y0 }],
      type: 'touchMove',
    });
    await client.send('Input.dispatchTouchEvent', {
      touchPoints: [{ x: x1, y: y0 }],
      type: 'touchMove',
    });
    await client.send('Input.dispatchTouchEvent', {
      touchPoints: [],
      type: 'touchEnd',
    });
    await client.detach();

    await expect(tray.locator('[aria-pressed="true"]')).toHaveCount(1);
    await expect(page.getByRole('group', { name: /^已选/ })).toContainText(
      '已选 1 张',
    );

    // A stationary tap toggles the same tile back off.
    const client2 = await page.context().newCDPSession(page);
    await client2.send('Input.dispatchTouchEvent', {
      touchPoints: [{ x: x0, y: y0 }],
      type: 'touchStart',
    });
    await client2.send('Input.dispatchTouchEvent', {
      touchPoints: [],
      type: 'touchEnd',
    });
    await client2.detach();
    await expect(tray.locator('[aria-pressed="true"]')).toHaveCount(0);

    await expectNoHorizontalOverflow(page);
    expectNoPageErrors(errors);
  });

  test('calculator appends a run by palette touch drag', async ({ page }) => {
    const errors = watchPageErrors(page);
    await page.goto('./#/calculator');
    await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
    await page.keyboard.press('Delete');

    const palette = page.getByRole('region', { name: '牌选择器' });
    await touchDrag(
      page,
      palette.getByRole('button', { exact: true, name: '一万' }),
      palette.getByRole('button', { exact: true, name: '三万' }),
    );

    const tray = page.getByRole('group', { exact: true, name: '手牌' });
    await expect(tray.getByRole('button')).toHaveCount(3);

    await expectNoHorizontalOverflow(page);
    expectNoPageErrors(errors);
  });

  test('calculator scrolls the page on a vertical palette touch drag', async ({
    page,
  }) => {
    const errors = watchPageErrors(page);
    await page.goto('./#/calculator');
    await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
    await page.keyboard.press('Delete');

    const palette = page.getByRole('region', { name: '牌选择器' });
    const start = await palette
      .getByRole('button', { exact: true, name: '一万' })
      .boundingBox();
    if (start === null) {
      throw new Error('the palette is not laid out');
    }
    const x = start.x + start.width / 2;
    const y = start.y + start.height / 2;
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', {
      touchPoints: [{ x, y }],
      type: 'touchStart',
    });
    const moves = Array.from({ length: 10 }, (_, offset) => ({
      x,
      y: y - (offset + 1) * 18,
    }));
    await moves.reduce<Promise<unknown>>(
      (previous, point) =>
        previous.then(() =>
          client.send('Input.dispatchTouchEvent', {
            touchPoints: [point],
            type: 'touchMove',
          }),
        ),
      Promise.resolve(),
    );
    await client.send('Input.dispatchTouchEvent', {
      touchPoints: [],
      type: 'touchEnd',
    });
    await client.detach();

    // The vertical gesture belongs to the browser's scroll handling.
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBeGreaterThan(0);
    const tray = page.getByRole('group', { exact: true, name: '手牌' });
    await expect(tray.getByRole('button')).toHaveCount(0);

    await expectNoHorizontalOverflow(page);
    expectNoPageErrors(errors);
  });
});
