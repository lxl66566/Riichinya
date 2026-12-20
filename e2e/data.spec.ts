import { readFile, writeFile } from 'node:fs/promises';

import { expect, test, type Download, type Page } from '@playwright/test';

import { STORAGE_VERSION, storageKey } from '../src/store/persistence';
import {
  DROPPED_SESSIONS_STORAGE_NAME,
  SESSIONS_STORAGE_NAME,
} from '../src/store/sessions';
import {
  createSession,
  entryLog,
  expectNoPageErrors,
  NAV_LABEL,
  watchPageErrors,
} from './helpers';

const SESSIONS_KEY = storageKey(SESSIONS_STORAGE_NAME);
const DROPPED_KEY = storageKey(DROPPED_SESSIONS_STORAGE_NAME);

/** Shape of the backup file written by `exportAll`. */
interface Backup {
  /** Present when the calculator draft was stored at export time. */
  draft?: { hand: { closedTiles: string[] } };
  exportedAt: string;
  sessions: { entries: { kind: string; label: string }[]; name: string }[];
  settings: { locale: string; rule: string };
  version: number;
}

const PLAYERS = ['玩家甲', '玩家乙', '玩家丙', '玩家丁'] as const;

/** Exported backup together with the file the browser downloaded. */
interface ExportedBackup {
  path: string;
  text: string;
}

/** The data management line, e.g. `当前 1 个对局，1 条记录。`. */
function countsText(sessions: number, entries: number): RegExp {
  return new RegExp(
    `当前\\s*${String(sessions)}\\s*个对局，\\s*${String(entries)}\\s*条记录`,
  );
}

/** Download of the dropped slot, read back from disk. */
async function downloadDropped(page: Page): Promise<string> {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { exact: true, name: '下载隔离数据' }).click();
  const download: Download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^riichinya-\d{8}-\d{6}\.json$/);
  const path = await download.path();
  if (!path) {
    throw new Error('download was not saved next to the test');
  }
  return readFile(path, 'utf8');
}

async function exportBackup(page: Page): Promise<ExportedBackup> {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '导出全部数据' }).click();
  const download: Download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^riichinya-\d{8}-\d{6}\.json$/);
  const path = await download.path();
  if (!path) {
    throw new Error('download was not saved next to the test');
  }
  return { path, text: await readFile(path, 'utf8') };
}

async function importBackup(page: Page, json: string): Promise<void> {
  await openImport(page);
  await page.getByLabel('备份文件内容').fill(json);
  await page.getByRole('button', { name: '校验数据' }).click();
  const confirm = page.getByRole('dialog', { name: '确认导入' });
  await confirm.getByRole('button', { name: '替换并导入' }).click();
  await expect(confirm).toBeHidden();
}

async function navigate(page: Page, label: string): Promise<void> {
  await page
    .getByRole('navigation', { name: NAV_LABEL })
    .getByRole('link', { exact: true, name: label })
    .click();
}

async function openImport(page: Page): Promise<void> {
  await page.getByRole('button', { name: '导入数据' }).click();
  await expect(page.getByRole('dialog', { name: '导入数据' })).toBeVisible();
}

/**
 * Moves the stored sessions payload into the dropped slot and empties the store
 * key, so the next load reads an empty list next to a quarantined copy.
 */
async function quarantineStoredSessions(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(key => localStorage.getItem(key), SESSIONS_KEY))
    .not.toBeNull();
  await page.evaluate(
    ({ droppedKey, sessionsKey, version }) => {
      const raw = localStorage.getItem(sessionsKey);
      if (raw === null) {
        throw new Error('the sessions store was not written');
      }
      localStorage.setItem(droppedKey, raw);
      localStorage.setItem(sessionsKey, JSON.stringify({ data: [], version }));
    },
    {
      droppedKey: DROPPED_KEY,
      sessionsKey: SESSIONS_KEY,
      version: STORAGE_VERSION,
    },
  );
}

/** Session with one recorded hand, so the backup carries entries too. */
async function seedSession(page: Page, name: string): Promise<void> {
  await page.goto('./#/game');
  await createSession(page, { name, playerNames: PLAYERS });
  await page.getByRole('button', { name: '快速和了' }).click();
  await page
    .getByRole('dialog', { name: '快速和了' })
    .getByRole('button', { name: '记录和了' })
    .click();
  await expect(entryLog(page).getByRole('listitem')).toHaveCount(1);
}

test('export downloads a complete backup file', async ({ page }) => {
  const errors = watchPageErrors(page);
  await seedSession(page, '导出台账');
  // The in-progress hand travels with the backup.
  await page.goto('./#/calculator');
  await expect(page.getByRole('region', { name: '手牌输入' })).toBeVisible();
  await page.keyboard.press('Delete');
  await page.keyboard.type('123p');
  await navigate(page, '设置');

  const text = await exportBackup(page);
  const backup = JSON.parse(text.text) as Backup;

  // Mirrors EXPORT_VERSION; the settings payload carries no version of its own.
  expect(backup.version).toBe(1);
  expect(backup.settings).toEqual({ locale: 'zh', rule: 'yonma' });
  expect(backup.exportedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
  expect(backup.sessions.map(session => session.name)).toEqual(['导出台账']);
  expect(backup.draft?.hand.closedTiles).toEqual(['1p', '2p', '3p']);
  const entries = backup.sessions.flatMap(session => session.entries);
  expect(entries).toHaveLength(1);
  expect(entries[0]?.kind).toBe('hand');

  expectNoPageErrors(errors);
});

test('importing a backup restores the exported state', async ({ page }) => {
  const errors = watchPageErrors(page);
  await seedSession(page, '导出台账');
  await navigate(page, '设置');
  const text = await exportBackup(page);

  await page.getByRole('button', { name: '清空所有数据' }).click();
  await page
    .getByRole('dialog', { name: '清空所有数据' })
    .getByRole('button', { name: '清空' })
    .click();
  await expect(page.getByText(countsText(0, 0))).toBeVisible();

  await importBackup(page, text.text);

  await expect(
    page.getByText('已导入 1 个对局 / 1 条记录', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText(countsText(1, 1))).toBeVisible();
  await navigate(page, '对局记分');
  await expect(
    page.getByRole('heading', { level: 2, name: '导出台账' }),
  ).toBeVisible();
  await expect(entryLog(page).getByRole('listitem')).toHaveCount(1);

  expectNoPageErrors(errors);
});

test('rejects malformed JSON and keeps the current data', async ({ page }) => {
  const errors = watchPageErrors(page);
  await seedSession(page, '现有对局');
  await navigate(page, '设置');
  await expect(page.getByText(countsText(1, 1))).toBeVisible();

  await openImport(page);
  await page.getByLabel('备份文件内容').fill('{ "version": 1, ');
  await page.getByRole('button', { name: '校验数据' }).click();

  const dialog = page.getByRole('dialog', { name: '导入数据' });
  await expect(dialog.getByRole('alert')).toContainText('invalid JSON');
  await expect(dialog.getByRole('button', { name: '替换并导入' })).toBeHidden();

  await dialog.getByRole('button', { name: '关闭' }).click();
  await expect(page.getByText(countsText(1, 1))).toBeVisible();
  await navigate(page, '对局记分');
  await expect(
    page.getByRole('heading', { level: 2, name: '现有对局' }),
  ).toBeVisible();

  expectNoPageErrors(errors);
});

test('imports an exported file through the file picker', async ({ page }) => {
  const errors = watchPageErrors(page);
  await seedSession(page, '文件导入');
  await navigate(page, '设置');
  const backup = await exportBackup(page);

  await page.getByRole('button', { name: '清空所有数据' }).click();
  await page
    .getByRole('dialog', { name: '清空所有数据' })
    .getByRole('button', { name: '清空' })
    .click();
  await expect(page.getByText(countsText(0, 0))).toBeVisible();

  // The picker fills the same textarea the paste flow uses.
  await openImport(page);
  await page.getByLabel('选择备份文件').setInputFiles(backup.path);
  const textarea = page.getByLabel('备份文件内容');
  await expect(textarea).toHaveValue(/"version": 1/);
  await page.getByRole('button', { name: '校验数据' }).click();
  const confirm = page.getByRole('dialog', { name: '确认导入' });
  await confirm.getByRole('button', { name: '替换并导入' }).click();

  await expect(page.getByText(countsText(1, 1))).toBeVisible();
  await navigate(page, '对局记分');
  await expect(
    page.getByRole('heading', { level: 2, name: '文件导入' }),
  ).toBeVisible();

  expectNoPageErrors(errors);
});

test('rejects a backup from another version and keeps the data', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await seedSession(page, '现有对局');
  await navigate(page, '设置');
  const backup = await exportBackup(page);

  // A newer format is not migrated; the import must fail before writing.
  const nextVersion = test.info().outputPath('backup-v2.json');
  await writeFile(
    nextVersion,
    JSON.stringify({ ...(JSON.parse(backup.text) as Backup), version: 2 }),
  );

  await openImport(page);
  await page.getByLabel('选择备份文件').setInputFiles(nextVersion);
  await expect(page.getByLabel('备份文件内容')).toHaveValue(/"version":2\}/);
  await page.getByRole('button', { name: '校验数据' }).click();

  const dialog = page.getByRole('dialog', { name: '导入数据' });
  await expect(dialog.getByRole('alert')).toBeVisible();
  await expect(dialog.getByRole('button', { name: '替换并导入' })).toBeHidden();
  await dialog.getByRole('button', { name: '关闭' }).click();
  await expect(dialog).toBeHidden();

  await expect(page.getByText(countsText(1, 1))).toBeVisible();
  await navigate(page, '对局记分');
  await expect(
    page.getByRole('heading', { level: 2, name: '现有对局' }),
  ).toBeVisible();

  expectNoPageErrors(errors);
});

test('clearing all data resets the stores', async ({ page }) => {
  const errors = watchPageErrors(page);
  await seedSession(page, '待清空');
  await navigate(page, '设置');

  await page.getByRole('button', { name: '清空所有数据' }).click();
  await page
    .getByRole('dialog', { name: '清空所有数据' })
    .getByRole('button', { name: '清空' })
    .click();

  await expect(page.getByText(countsText(0, 0))).toBeVisible();
  await page.reload();
  await expect(page.getByText(countsText(0, 0))).toBeVisible();
  await navigate(page, '对局记分');
  await expect(page.getByText('还没有对局')).toBeVisible();

  expectNoPageErrors(errors);
});

test('restores quarantined sessions from the dropped slot', async ({
  page,
}) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/game');
  await createSession(page, { name: '隔离对局', playerNames: PLAYERS });
  await quarantineStoredSessions(page);

  // The reload drops the sessions from memory, so only the slot holds them.
  await page.goto('./#/settings');
  await page.reload();
  await expect(page.getByText(countsText(0, 0))).toBeVisible();
  await expect(page.getByText('隔离区保存了 1 个对局')).toBeVisible();

  const droppedRaw = await page.evaluate(
    key => localStorage.getItem(key),
    DROPPED_KEY,
  );
  expect(await downloadDropped(page)).toBe(droppedRaw);

  await page.getByRole('button', { exact: true, name: '恢复隔离数据' }).click();
  const dialog = page.getByRole('dialog', { name: '恢复隔离数据' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { exact: true, name: '恢复' }).click();

  await expect(
    page.getByText('已恢复 1 个对局', { exact: false }),
  ).toBeVisible();
  await expect(page.getByText(countsText(1, 0))).toBeVisible();
  // The slot holds one generation; a successful restore consumes it.
  await expect(
    page.getByRole('heading', { level: 3, name: '隔离数据' }),
  ).toBeHidden();
  expect(
    await page.evaluate(key => localStorage.getItem(key), DROPPED_KEY),
  ).toBeNull();

  await navigate(page, '对局记分');
  await expect(
    page.getByRole('heading', { level: 2, name: '隔离对局' }),
  ).toBeVisible();

  expectNoPageErrors(errors);
});

test('keeps a corrupt dropped payload downloadable', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/settings');
  await page.evaluate(key => {
    localStorage.setItem(key, '{"data": [');
  }, DROPPED_KEY);
  await page.reload();

  await expect(
    page.getByText('隔离区的内容无法解析为对局列表，只能下载原始内容。'),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { exact: true, name: '恢复隔离数据' }),
  ).toBeDisabled();
  expect(await downloadDropped(page)).toBe('{"data": [');

  expectNoPageErrors(errors);
});

test('default rule survives a reload', async ({ page }) => {
  const errors = watchPageErrors(page);
  await page.goto('./#/settings');

  const rule = () => page.getByRole('group', { name: '默认规则' });
  await rule().getByRole('button', { name: '三麻' }).click();
  await expect(rule().getByRole('button', { name: '三麻' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await page.reload();
  await expect(rule().getByRole('button', { name: '三麻' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(rule().getByRole('button', { name: '四麻' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  expectNoPageErrors(errors);
});
