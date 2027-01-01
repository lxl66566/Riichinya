import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  expectNoHorizontalOverflow,
  expectNoPageErrors,
  runInOrder,
  watchPageErrors,
} from './helpers';

/** Step title and caption summary, in the order the settings page shows them. */
const STEPS = [
  { summary: '填写四位玩家名称', title: '新建对局' },
  { summary: '谁立直，就点谁那一行的「立直」', title: '立直记分' },
  { summary: '拖动多选手牌，再点吃、碰或杠', title: '吃碰杠' },
  { summary: '选好场次与和了者后提交', title: '记入牌局' },
  { summary: '手动改场风轮转、场风、局数、本场与亲家', title: '调整局况' },
] as const;

/** Waits until the visible tutorial picture has decoded. */
async function expectLoadedImage(image: Locator): Promise<void> {
  await expect
    .poll(() =>
      image.evaluate(
        element =>
          element instanceof HTMLImageElement &&
          element.complete &&
          element.naturalWidth > 0,
      ),
    )
    .toBe(true);
}

function tutorial(page: Page): Locator {
  return page.getByRole('region', { name: '使用教程' });
}

function tutorialImage(page: Page): Locator {
  return tutorial(page).getByRole('img');
}

test('settings tutorial switches steps and loads every image', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/settings');
  await expect(tutorial(page)).toBeVisible();
  await expect(tutorialImage(page)).toHaveAttribute(
    'alt',
    `${STEPS[0].title}：${STEPS[0].summary}`,
  );
  await expectLoadedImage(tutorialImage(page));

  await runInOrder(
    STEPS.map((step, index) => async () => {
      const number = String(index + 1);
      const button = tutorial(page).getByRole('button', {
        name: `${number} ${step.title}`,
      });
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(
        tutorial(page).getByText(
          `第 ${number} 步 / 共 ${String(STEPS.length)} 步`,
        ),
      ).toBeVisible();
      await expect(tutorialImage(page)).toHaveAttribute(
        'alt',
        `${step.title}：${step.summary}`,
      );
      await expectLoadedImage(tutorialImage(page));
    }),
  );

  // The phone layout wraps the step chips under the picture without overflowing.
  await page.setViewportSize({ height: 640, width: 360 });
  await expect(tutorial(page)).toBeVisible();
  await expect(
    tutorial(page).getByRole('button', { name: '5 调整局况' }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
  expectNoPageErrors(errors);
});
