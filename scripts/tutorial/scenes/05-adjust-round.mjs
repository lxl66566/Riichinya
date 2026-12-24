/**
 * Step 5: correct the round wind, hand number, honba and dealer on the game page.
 * Run: node scripts/tutorial/scenes/05-adjust-round.mjs
 */
import { APP_URL, capture, compose, runInOrder, withApp } from '../lib.mjs';

const data = await withApp(async page => {
  await page.goto(`${APP_URL}#/game`);
  await page.getByRole('button', { name: /^新建(对局)?$/ }).click();
  const create = page.getByRole('dialog', { name: '新建对局' });
  await create.getByLabel('对局名称').fill('周五牌局');
  const names = ['玩家甲', '玩家乙', '玩家丙', '玩家丁'];
  await runInOrder(
    names.map(
      (name, index) => () => create.getByLabel(`玩家 ${index + 1}`).fill(name),
    ),
  );
  await create.getByRole('button', { name: '创建' }).click();
  await page.waitForTimeout(250);

  // Rotate once so the dialog opens on a lived-in round state.
  await page.getByRole('button', { name: '轮庄' }).click();
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: '调整局况' }).click();
  await page.waitForTimeout(350);

  const dialog = page.getByRole('dialog', { name: '调整局况' });
  const windGroup = dialog.getByRole('group', { name: '场风' });
  const dealerGroup = dialog.getByRole('group', { name: '亲家' });
  const south = windGroup.getByRole('button', { exact: true, name: '南' });
  const save = dialog.getByRole('button', { name: '保存' });

  const boxes = {
    dealerGroup: await dealerGroup.boundingBox(),
    dialog: await dialog.boundingBox(),
    save: await save.boundingBox(),
    south: await south.boundingBox(),
    windGroup: await windGroup.boundingBox(),
  };
  const shot = await capture(page);
  return { boxes, shot };
});

const { boxes, shot } = data;
const wind = boxes.windGroup;
const dialog = boxes.dialog;
const south = boxes.south;
if (!wind || !dialog || !south) {
  throw new Error('round state dialog controls are not laid out');
}

const lens = { cx: 287, cy: 108, d: 184 };
const formTop = wind.y - 28;
const formBottom =
  (boxes.dealerGroup?.y ?? wind.y) + (boxes.dealerGroup?.height ?? 0) + 8;
const file = await compose({
  cards: [
    {
      body: '<p>点「<b>轮庄</b>」可快速换亲家，「连庄」加一本场；记分有误时点「<b>调整局况</b>」，手动改场风（东场 / 南场）、局数、本场与亲家，保存后只影响之后的记分。</p>',
      step: '05',
      title: '记分不对？手动调整局况',
      total: 5,
      w: 344,
      x: 23,
      y: dialog.y + dialog.height + 14,
    },
  ],
  lenses: [
    {
      connector: {
        curve: -18,
        from: {
          x: south.x + south.width / 2,
          y: south.y + south.height / 2,
        },
      },
      cx: lens.cx,
      cy: lens.cy,
      d: lens.d,
      focus: {
        x: south.x + south.width / 2,
        y: south.y + south.height / 2,
      },
      zoom: 1.75,
    },
  ],
  marks: [
    {
      size: 0.62,
      type: 'tap',
      x: south.x + south.width * 0.74,
      y: south.y + south.height * 0.76,
    },
  ],
  name: '05-adjust-round',
  scrim: 0.56,
  shot,
  spotlights: [
    {
      h: formBottom - formTop,
      r: 14,
      w: dialog.width - 32,
      x: dialog.x + 16,
      y: formTop,
    },
  ],
});
console.log({ boxes, file });
