/**
 * Shared helpers for the e2e specs. `testMatch` in `playwright.config.ts` only
 * collects `*.spec.ts`, so this module is imported, never run as a suite.
 */
import { expect, type Locator, type Page } from '@playwright/test';

import { STORAGE_VERSION, storageKey } from '../src/store/persistence';
import { SESSIONS_STORAGE_NAME } from '../src/store/sessions';

/** Accessible name of the app shell navigation (header and tab bar). */
export const NAV_LABEL = '主导航';

export type RuleKind = 'sanma' | 'yonma';

export interface SessionSeed {
  name: string;
  playerNames: readonly string[];
  rule?: RuleKind;
}

/** Structured hand record; mirrors the quick and calculator variants of `handDetailSchema`. */
export type StoredHandDetail =
  | {
      dealerPlayerId?: string;
      discarderPlayerId?: string;
      fu: number;
      han: number;
      honba: number;
      limit?: string;
      points: number;
      riichiSticks?: number;
      roundNumber?: number;
      roundWind: 'east' | 'north' | 'south' | 'west';
      source: 'calculator';
      winMethod: 'ron' | 'tsumo';
      winnerPlayerId?: string;
      yaku: string[];
    }
  | {
      dealerPlayerId?: string;
      discarderPlayerId?: string;
      fu?: number;
      han?: number;
      honba: number;
      riichiSticks?: number;
      roundText: string;
      source: 'quick';
      winMethod: 'ron' | 'tsumo';
      winnerIsDealer: boolean;
      winnerPlayerId?: string;
    };

/** Persisted session shape; mirrors `sessionsSchema` in the store. */
export interface StoredSession {
  createdAt: number;
  entries: {
    createdAt: number;
    deltas: Record<string, number>;
    detail?: StoredHandDetail;
    id: string;
    kind: 'adjust' | 'draw' | 'hand' | 'riichi';
    label: string;
    potDelta: number;
  }[];
  id: string;
  name: string;
  players: { id: string; name: string }[];
  returnScore: number;
  rule: RuleKind;
  startScore: number;
  uma: number[];
}

/** Creates a session through the game page dialog and waits for it to close. */
export async function createSession(
  page: Page,
  seed: SessionSeed,
): Promise<void> {
  // The empty state offers `新建对局`, the session bar offers `新建`.
  await page.getByRole('button', { name: /^新建(对局)?$/ }).click();
  const dialog = page.getByRole('dialog', { name: '新建对局' });
  await expect(dialog).toBeVisible();
  await fillField(dialog.getByLabel('对局名称'), seed.name);
  if (seed.rule === 'sanma') {
    await dialog
      .getByRole('group', { name: '规则' })
      .getByRole('button', { name: '三麻' })
      .click();
  }
  await runInOrder(
    seed.playerNames.map(
      (playerName, index) => () =>
        fillField(dialog.getByLabel(`玩家 ${String(index + 1)}`), playerName),
    ),
  );
  await dialog.getByRole('button', { name: '创建' }).click();
  await expect(dialog).toBeHidden();
}

/**
 * Deletes one entry through its confirmation dialog; the dialog stays open when
 * the store rejects the deletion, so the caller can assert the error.
 */
export async function deleteEntry(
  page: Page,
  entry: Locator,
): Promise<Locator> {
  await entry.getByRole('button', { name: '删除' }).click();
  const confirm = page.getByRole('dialog', { name: '删除记录' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: '删除' }).click();
  return confirm;
}

/** The log of recorded entries on the game page. */
export function entryLog(page: Page): Locator {
  return page.getByRole('list', { name: '记分记录' });
}

/** Asserts one player's standings row, in table column order. */
export async function expectBoardRow(
  page: Page,
  playerName: string,
  cells: readonly string[],
): Promise<void> {
  await expect
    .poll(() => boardCells(standingsRow(page, playerName)))
    .toEqual([...cells]);
}

/**
 * Asserts the whole standings table, in rank order. The trailing action column
 * holds buttons rather than data, so it is excluded from the comparison.
 */
export async function expectBoardRows(
  page: Page,
  rows: readonly (readonly string[])[],
): Promise<void> {
  await expect
    .poll(() =>
      page
        .getByRole('row')
        .evaluateAll(elements =>
          elements
            .filter(row => row.querySelectorAll('td').length > 0)
            .map(row =>
              [...row.querySelectorAll('td')]
                .slice(0, -1)
                .map(cell => cell.textContent.trim()),
            ),
        ),
    )
    .toEqual(rows);
}

/** Modal dialogs sit in the middle of the viewport, not in a corner. */
export async function expectCentered(locator: Locator): Promise<void> {
  await expect
    .poll(async () => {
      const box = await locator.boundingBox();
      const viewport = locator.page().viewportSize();
      if (box === null || viewport === null) {
        return false;
      }
      const offsetX = box.x + box.width / 2 - viewport.width / 2;
      const offsetY = box.y + box.height / 2 - viewport.height / 2;
      return Math.max(Math.abs(offsetX), Math.abs(offsetY)) <= 1;
    })
    .toBe(true);
}

/** The document itself must not scroll sideways on a phone viewport. */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    )
    .toBeLessThanOrEqual(1);
}

export function expectNoPageErrors(errors: readonly string[]): void {
  expect(errors, 'console errors or uncaught exceptions').toEqual([]);
}

/**
 * Fills a controlled field. The fields commit on the native `input` event;
 * the blur keeps any focus-dependent behavior deterministic.
 */
export async function fillField(
  locator: Locator,
  value: string,
): Promise<void> {
  await locator.fill(value);
  await locator.blur();
}

/**
 * Runs UI steps one after another. Concurrent actions on one page race for focus
 * and the current route, so the specs sequence their steps.
 */
export async function runInOrder(
  steps: readonly (() => Promise<void>)[],
): Promise<void> {
  await steps.reduce<Promise<void>>(
    (previous, step) => previous.then(() => step()),
    Promise.resolve(),
  );
}

/**
 * Writes the session store payload directly and reloads. The create dialog only
 * builds full tables, so shapes like a three-player 四麻 table need seeding.
 */
export async function seedSessions(
  page: Page,
  sessions: readonly StoredSession[],
): Promise<void> {
  await page.goto('./#/game');
  await page.evaluate(
    ({ key, payload, version }) => {
      localStorage.setItem(key, JSON.stringify({ data: payload, version }));
    },
    {
      key: storageKey(SESSIONS_STORAGE_NAME),
      payload: sessions as StoredSession[],
      version: STORAGE_VERSION,
    },
  );
  await page.reload();
}

/** A player card of the 360px standings layout. */
export function standingsCard(page: Page, playerName: string): Locator {
  return page
    .getByRole('article')
    .filter({ has: page.getByText(playerName, { exact: true }) });
}

/**
 * Row of the standings board. Desktop renders a table, the 360px layout cards;
 * a player appears in exactly one of the two because the other is `display:none`.
 */
export function standingsRow(page: Page, playerName: string): Locator {
  return page.getByRole('row', { name: playerName });
}

/**
 * Collects what a healthy page must not produce: console messages of type
 * `error` and uncaught exceptions. Warnings are excluded on purpose —
 * `persistence.ts` warns once when a stored payload is rejected, which is the
 * documented fallback path rather than a failure.
 */
export function watchPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', error => {
    errors.push(error.message);
  });
  return errors;
}

/**
 * Cells of one standings row: 位, 玩家, 点数, 返点差, 马点, 预计. The action
 * column is dropped for the same reason as in `expectBoardRows`.
 */
async function boardCells(row: Locator): Promise<string[]> {
  return row.evaluate(element =>
    [...element.querySelectorAll('td')]
      .slice(0, -1)
      .map(cell => cell.textContent.trim()),
  );
}
