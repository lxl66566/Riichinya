/**
 * Step 3: drag across tiles in the tray to build a meld on the calculator.
 * Run: node scripts/tutorial/scenes/03-meld-drag.mjs
 */
import { APP_URL, capture, compose, withApp } from '../lib.mjs';

/** Winning hand with a clean triplet first so the pick never offers a red five. */
const HAND = '111m234p678p234s22z';
/** Magnifier geometry, shared by the connector and the in-lens tap ripple. */
const LENS = { cx: 296, cy: 505, d: 164 };

const scene = await withApp(async page => {
  await page.goto(`${APP_URL}#/calculator`);
  await page.waitForTimeout(400);
  await page.keyboard.press('Delete');
  await page.keyboard.type(HAND, { delay: 15 });
  await page.waitForTimeout(200);

  const situation = page.getByRole('region', { name: '和了状况' });
  await situation
    .getByRole('group', { name: '自风' })
    .getByRole('button', { name: '南' })
    .click();
  await situation
    .getByRole('group', { exact: true, name: '立直' })
    .getByRole('button', { exact: true, name: '立直' })
    .click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);

  const tiles = page.locator('[data-tray-index]');
  const boxes = await Promise.all(
    [0, 1, 2].map(index => tiles.nth(index).boundingBox()),
  );
  const from = {
    x: boxes[0].x + boxes[0].width / 2,
    y: boxes[0].y + boxes[0].height / 2,
  };
  const to = {
    x: boxes[2].x + boxes[2].width / 2,
    y: boxes[2].y + boxes[2].height / 2,
  };

  // Real horizontal drag across the three concealed tiles.
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, from.y - 1, { steps: 12 });
  await page.mouse.move(to.x, to.y, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(300);

  const selected = await Promise.all(
    [0, 1, 2].map(index => tiles.nth(index).boundingBox()),
  );
  const bar = page.getByRole('group', { name: '已选 3 张' });
  const barBox = await bar.boundingBox();
  const meldButton = async name =>
    bar.getByRole('button', { exact: true, name }).boundingBox();
  const chi = await meldButton('吃');
  const pon = await meldButton('碰');
  const shot = await capture(page);
  return { barBox, chi, pon, selected, shot };
});

const { barBox, chi, pon, selected, shot } = scene;
const firstTile = selected[0];
const lastTile = selected[2];
const tilesTop = Math.min(firstTile.y, lastTile.y);
const tilesBottom = Math.max(
  firstTile.y + firstTile.height,
  lastTile.y + lastTile.height,
);
const tileY = (tilesTop + tilesBottom) / 2;

// The lens frames both meld buttons, 吃 and 碰.
const pairLeft = chi.x;
const pairRight = pon.x + pon.width;
const focus = {
  x: (pairLeft + pairRight) / 2,
  y: pon.y + pon.height / 2,
};
const zoom = LENS.d / (pairRight - pairLeft + 8);
const ponCenter = { x: pon.x + pon.width / 2, y: focus.y };
const ripple = {
  x: LENS.cx + (ponCenter.x - focus.x) * zoom,
  y: LENS.cy + (ponCenter.y - focus.y) * zoom,
};

const tapRipple =
  `<div style="position:absolute;left:${ripple.x - 34}px;top:${ripple.y - 34}px;width:68px;height:68px;border-radius:50%;border:2.2px solid rgba(255,207,99,.92);box-shadow:0 0 14px rgba(255,207,99,.6), inset 0 0 12px rgba(255,207,99,.16);"></div>` +
  `<div style="position:absolute;left:${ripple.x - 23}px;top:${ripple.y - 23}px;width:46px;height:46px;border-radius:50%;border:1.5px solid rgba(255,255,255,.8);box-shadow:0 0 8px rgba(255,255,255,.45);"></div>`;

const file = await compose({
  cards: [
    {
      body: '<p>全部牌选好后，用手指<b>从第一张滑过</b>要组合的牌即可多选：选 3 张会给出「<b>吃 / 碰</b>」，选 4 张会给出「<b>大明杠 / 加杠 / 暗杠</b>」，点对应按钮即可成为副露。</p>',
      step: '03',
      title: '滑过要组合的牌，多选后再点按钮',
      total: 5,
      w: 344,
      x: 23,
      y: 622,
    },
  ],
  extraHtml: tapRipple,
  lenses: [
    {
      connector: { curve: -20, from: focus },
      cx: LENS.cx,
      cy: LENS.cy,
      d: LENS.d,
      focus,
      zoom,
    },
  ],
  marks: [
    {
      points: [
        [firstTile.x + 6, tileY + 1],
        [(firstTile.x + pairRight) / 2 - 4, tileY - 4],
        [lastTile.x + lastTile.width + 3, tileY],
      ],
      type: 'swipe',
    },
  ],
  name: '03-meld-drag',
  scrim: 0.55,
  shot,
  spotlights: [
    {
      h: tilesBottom - tilesTop + 14,
      r: 12,
      w: lastTile.x + lastTile.width - firstTile.x + 14,
      x: firstTile.x - 7,
      y: tilesTop - 7,
    },
    {
      h: barBox.height + 12,
      r: 14,
      w: barBox.width + 12,
      x: barBox.x - 6,
      y: barBox.y - 6,
    },
  ],
});
console.log(file, JSON.stringify({ chi, focus, pon, ripple, zoom }));
