/**
 * Step 2: declare riichi from the score board on the game page.
 * Run: node scripts/tutorial/scenes/02-riichi.mjs
 */
import { APP_URL, capture, compose, runInOrder, withApp } from '../lib.mjs';

const probe = await withApp(async page => {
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

  // 玩家甲 takes the first hand so the declarer stays on top of the board.
  await page.getByRole('button', { name: '快速和了' }).click();
  const hand = page.getByRole('dialog', { name: '快速和了' });
  await hand
    .getByRole('group', { name: '放铳者' })
    .getByRole('button', { name: '玩家丙' })
    .click();
  await hand.getByLabel('番数').fill('3');
  await hand.getByLabel('符数').fill('30');
  await hand.getByRole('button', { name: '记录和了' }).click();
  await page.waitForTimeout(250);

  // 玩家甲 stays the dealer after the first hand, keeping the declarer on top.
  const declarer = page.getByRole('article').filter({ hasText: '玩家甲' });
  await declarer.getByRole('button', { name: '立直' }).click();
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);

  const card = page.getByRole('article').filter({ hasText: '玩家甲' });
  const cardBox = await card.boundingBox();
  const riichiBox = await card
    .getByRole('button', { name: '立直' })
    .boundingBox();
  const shot = await capture(page);
  return { cardBox, riichiBox, shot };
});

const { cardBox, riichiBox, shot } = probe;
const buttonCenter = {
  x: riichiBox.x + riichiBox.width / 2,
  y: riichiBox.y + riichiBox.height / 2,
};
const file = await compose({
  cards: [
    {
      body: '<p>谁立直，就点谁那一行的「<b>立直</b>」：立刻扣除 <b>1,000 点</b> 放进供托。等这局和了时，供托会一起算给和了家。</p>',
      step: '02',
      title: '立直时，点对局里的「立直」',
      total: 5,
      w: 344,
      x: 23,
      y: 660,
    },
  ],
  lenses: [
    {
      connector: { curve: -22, from: buttonCenter },
      cx: 297,
      cy: 140,
      d: 164,
      focus: { x: buttonCenter.x + 8, y: buttonCenter.y },
      zoom: 2.2,
    },
  ],
  marks: [
    {
      size: 0.62,
      type: 'tap',
      x: riichiBox.x + riichiBox.width * 0.74,
      y: riichiBox.y + riichiBox.height * 0.76,
    },
  ],
  name: '02-riichi',
  scrim: 0.56,
  shot,
  spotlights: [
    {
      h: cardBox.height + 8,
      r: 14,
      w: cardBox.width + 8,
      x: cardBox.x - 4,
      y: cardBox.y - 4,
    },
  ],
});
console.log(file);
