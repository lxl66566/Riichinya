/**
 * Step 1: create a session by filling the four player names.
 * Run: node scripts/tutorial/scenes/01-create-session.mjs
 */
import { APP_URL, capture, compose, runInOrder, withApp } from '../lib.mjs';

const PLAYER_NAMES = ['玩家甲', '玩家乙', '玩家丙', '玩家丁'];

const state = await withApp(async page => {
  await page.goto(`${APP_URL}#/game`);
  await page.getByRole('button', { name: /^新建(对局)?$/ }).click();
  const dialog = page.getByRole('dialog', { name: '新建对局' });
  await dialog.getByLabel('对局名称').fill('周五牌局');
  const fields = PLAYER_NAMES.map((_, index) =>
    dialog.getByLabel(`玩家 ${index + 1}`),
  );
  await runInOrder(
    fields.map((field, index) => () => field.fill(PLAYER_NAMES[index])),
  );
  // Drop the caret ring so the four name fields read as one calm grid.
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  });
  await page.waitForTimeout(250);

  const fieldBoxes = await Promise.all(
    fields.map(field => field.locator('..').boundingBox()),
  );
  const ruleLabelBox = await dialog
    .getByText('规则', { exact: true })
    .first()
    .boundingBox();
  const createBox = await dialog
    .getByRole('button', { name: '创建' })
    .boundingBox();
  const shot = await capture(page);
  return { createBox, fieldBoxes, ruleLabelBox, shot };
});

/** Rendered height of the two-line caption card; keeps it clear of the rules row. */
const CARD_HEIGHT = 108;

const left = Math.min(...state.fieldBoxes.map(box => box.x));
const top = Math.min(...state.fieldBoxes.map(box => box.y));
const right = Math.max(...state.fieldBoxes.map(box => box.x + box.width));
const bottom = Math.max(...state.fieldBoxes.map(box => box.y + box.height));
const grid = { h: bottom - top, w: right - left, x: left, y: top };
const pad = 8;
const spotlight = {
  h: grid.h + pad * 2,
  r: 14,
  w: grid.w + pad * 2,
  x: grid.x - pad,
  y: grid.y - pad,
};
// The card covers the dialog header and the session-name field, stopping short
// of the rules row so the default rule stays readable next to the highlight.
const cardTop = Math.round(state.ruleLabelBox.y - 12 - CARD_HEIGHT);

const file = await compose({
  cards: [
    {
      body: '<p>点「<b>对局记分</b>」→「<b>新建对局</b>」，填好玩家 1–4 的名称；其余项保持默认即可，之后还能改。</p>',
      step: '01',
      title: '先填好四位玩家的名称',
      total: 5,
      w: 344,
      x: 23,
      y: cardTop,
    },
  ],
  marks: [
    {
      size: 0.62,
      type: 'tap',
      x: state.createBox.x + state.createBox.width * 0.74,
      y: state.createBox.y + state.createBox.height * 0.76,
    },
  ],
  name: '01-create-session',
  scrim: 0.5,
  shot: state.shot,
  spotlights: [spotlight],
});
console.log(file);
