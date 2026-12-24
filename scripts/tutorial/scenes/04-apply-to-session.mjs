/**
 * Step 4: apply a calculated hand to a game session from the result panel.
 * Run: node scripts/tutorial/scenes/04-apply-to-session.mjs
 */
import { APP_URL, capture, compose, runInOrder, withApp } from '../lib.mjs';

const boxOf = async locator => {
  const box = await locator.boundingBox();
  return (
    box && {
      h: box.height,
      w: box.width,
      x: box.x,
      y: box.y,
    }
  );
};

const fieldBoxOf = async select =>
  select.evaluate(element => {
    const label = element.closest('label');
    if (label === null) {
      return null;
    }
    const rect = label.getBoundingClientRect();
    return { h: rect.height, w: rect.width, x: rect.x, y: rect.y };
  });

const probe = await withApp(async page => {
  await page.goto(`${APP_URL}#/game`);
  await page.getByRole('button', { name: /^新建(对局)?$/ }).click();
  const createDialog = page.getByRole('dialog', { name: '新建对局' });
  await createDialog.getByLabel('对局名称').fill('周五牌局');
  const names = ['玩家甲', '玩家乙', '玩家丙', '玩家丁'];
  await runInOrder(
    names.map(
      (name, index) => () =>
        createDialog.getByLabel(`玩家 ${index + 1}`).fill(name),
    ),
  );
  await createDialog.getByRole('button', { name: '创建' }).click();
  await page.waitForTimeout(250);

  await page.goto(`${APP_URL}#/calculator`);
  await page.getByRole('region', { name: '计算结果' }).waitFor();
  await page.evaluate(() => {
    document.activeElement?.blur();
  });
  await page.keyboard.press('Delete');
  await page.keyboard.type('555m123p567p234s11z', { delay: 15 });

  await page
    .getByRole('group', { exact: true, name: '自风' })
    .getByRole('button', { exact: true, name: '南' })
    .click();
  await page
    .getByRole('group', { exact: true, name: '立直' })
    .getByRole('button', { exact: true, name: '立直' })
    .click();
  await page.waitForTimeout(200);

  const result = page.getByRole('region', { name: '计算结果' });
  await result.scrollIntoViewIfNeeded();
  await result.getByRole('button', { name: '记入牌局' }).click();

  const dialog = page.getByRole('dialog', { name: '记入牌局' });
  await dialog.waitFor();
  await page.waitForTimeout(200);

  const dialogBox = await boxOf(dialog);
  const sessionField = await fieldBoxOf(dialog.locator('select').nth(0));
  const winnerField = await fieldBoxOf(dialog.locator('select').nth(1));
  const confirmBox = await boxOf(
    dialog.getByRole('button', { name: '记入牌局' }),
  );
  const shot = await capture(page);
  return { confirmBox, dialogBox, sessionField, shot, winnerField };
});

const { confirmBox, dialogBox, sessionField, shot, winnerField } = probe;

const file = await compose({
  cards: [
    {
      body: '<p>在结果区点「<b>记入牌局</b>」，确认<b>对局（场次）</b>、<b>和了者</b><br />与立直者，核对各家增减后再次点「<b>记入牌局</b>」提交；<br />场风或规则不一致会被拦下。</p>',
      step: '04',
      title: '确认场次，再点「记入牌局」',
      total: 5,
      w: 354,
      x: 18,
      y: Math.round(dialogBox.y + dialogBox.h) + 5,
    },
  ],
  extraSvg: `<rect x="${winnerField.x - 5}" y="${winnerField.y - 5}" width="${winnerField.w + 10}" height="${winnerField.h + 10}" rx="14" fill="none" stroke="rgba(255,207,99,.5)" stroke-width="1.6" filter="url(#ringGlow)" />`,
  lenses: [
    {
      connector: {
        curve: 8,
        from: { x: sessionField.x + sessionField.w - 8, y: sessionField.y + 8 },
      },
      cx: 291,
      cy: 88,
      d: 174,
      // The zoom keeps the 对局 label and full session value inside the lens.
      focus: { x: sessionField.x + 79, y: sessionField.y + 31.4 },
      zoom: 1.03,
    },
  ],
  marks: [
    {
      size: 0.62,
      type: 'tap',
      x: confirmBox.x + confirmBox.w * 0.74,
      y: confirmBox.y + confirmBox.h * 0.76,
    },
  ],
  name: '04-apply-to-session',
  scrim: 0.52,
  shot,
  spotlights: [
    {
      h: sessionField.h + 10,
      r: 14,
      w: sessionField.w + 10,
      x: sessionField.x - 5,
      y: sessionField.y - 5,
    },
  ],
});
console.log(file);
