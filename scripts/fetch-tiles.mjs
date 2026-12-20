#!/usr/bin/env node
/**
 * Regenerates the tile faces in `src/assets/tiles/` from FluffyStuff's
 * riichi-mahjong-tiles set (CC0 1.0) and combines them into the sprite sheet
 * `src/assets/tile-sprite.svg`.
 *
 * The faces are committed, so this script is a maintenance tool rather than part
 * of the build. It downloads the `Regular` SVG set at a pinned commit, renames
 * the files to lower case, drops the Inkscape metadata with `pnpm dlx svgo` and
 * rebuilds the sprite from the optimized faces.
 *
 * Usage: node scripts/fetch-tiles.mjs
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { writeTileSprite } from './tile-sprite.mjs';

const REPOSITORY = 'FluffyStuff/riichi-mahjong-tiles';
/** Pinned upstream commit, so a rerun produces the same faces. */
const COMMIT = '26e127ba2117f45cdce5ea0225748cc0cfad3169';
const BASE_URL = `https://raw.githubusercontent.com/${REPOSITORY}/${COMMIT}/Regular`;
const NAMES = [
  'Man1',
  'Man2',
  'Man3',
  'Man4',
  'Man5',
  'Man6',
  'Man7',
  'Man8',
  'Man9',
  'Pin1',
  'Pin2',
  'Pin3',
  'Pin4',
  'Pin5',
  'Pin6',
  'Pin7',
  'Pin8',
  'Pin9',
  'Sou1',
  'Sou2',
  'Sou3',
  'Sou4',
  'Sou5',
  'Sou6',
  'Sou7',
  'Sou8',
  'Sou9',
  'Ton',
  'Nan',
  'Shaa',
  'Pei',
  'Haku',
  'Hatsu',
  'Chun',
  'Man5-Dora',
  'Pin5-Dora',
  'Sou5-Dora',
];

const REPOSITORY_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TILE_DIR = join(REPOSITORY_ROOT, 'src/assets/tiles');

function assetName(name) {
  return `${name.toLowerCase()}.svg`;
}

async function main() {
  mkdirSync(TILE_DIR, { recursive: true });
  const bodies = await Promise.all(
    NAMES.map(async name => {
      const response = await fetch(`${BASE_URL}/${name}.svg`);
      if (!response.ok) {
        throw new Error(`${name}: HTTP ${String(response.status)}`);
      }
      return [assetName(name), await response.text()];
    }),
  );
  for (const [file, body] of bodies) {
    writeFileSync(join(TILE_DIR, file), body);
  }
  const files = readdirSync(TILE_DIR).filter(file => file.endsWith('.svg'));
  if (files.length !== NAMES.length) {
    throw new Error(
      `Expected ${String(NAMES.length)} faces, found ${String(files.length)}`,
    );
  }
  execFileSync(
    process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
    ['dlx', 'svgo@3', '--quiet', '-r', TILE_DIR],
    { cwd: REPOSITORY_ROOT, shell: true, stdio: 'inherit' },
  );
  const views = writeTileSprite();
  console.log(
    `Wrote ${String(files.length)} tile faces to ${TILE_DIR} and ${String(views)} sprite views`,
  );
}

await main();
