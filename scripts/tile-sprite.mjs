#!/usr/bin/env node
/**
 * Builds `src/assets/tile-sprite.svg` from the individual faces in
 * `src/assets/tiles/`. Each face occupies one cell of a 6-column sheet with a
 * `<view>` id `tile-<notation>`; `tile-images.ts` appends that fragment to the
 * sprite URL, so the browser fetches one SVG instead of every face.
 *
 * The root keeps one face's 300x400 size and spans the whole sheet in its
 * `viewBox`, which gives every view fragment the same intrinsic ratio as the
 * standalone face it replaces.
 *
 * Usage: node scripts/tile-sprite.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Tile notation mapped to its face file stem, in sprite order. */
const FACES = [
  ['0m', 'man5-dora'],
  ['0p', 'pin5-dora'],
  ['0s', 'sou5-dora'],
  ['1m', 'man1'],
  ['1p', 'pin1'],
  ['1s', 'sou1'],
  ['1z', 'ton'],
  ['2m', 'man2'],
  ['2p', 'pin2'],
  ['2s', 'sou2'],
  ['2z', 'nan'],
  ['3m', 'man3'],
  ['3p', 'pin3'],
  ['3s', 'sou3'],
  ['3z', 'shaa'],
  ['4m', 'man4'],
  ['4p', 'pin4'],
  ['4s', 'sou4'],
  ['4z', 'pei'],
  ['5m', 'man5'],
  ['5p', 'pin5'],
  ['5s', 'sou5'],
  ['5z', 'haku'],
  ['6m', 'man6'],
  ['6p', 'pin6'],
  ['6s', 'sou6'],
  ['6z', 'hatsu'],
  ['7m', 'man7'],
  ['7p', 'pin7'],
  ['7s', 'sou7'],
  ['7z', 'chun'],
  ['8m', 'man8'],
  ['8p', 'pin8'],
  ['8s', 'sou8'],
  ['9m', 'man9'],
  ['9p', 'pin9'],
  ['9s', 'sou9'],
];

const FACE_WIDTH = 300;
const FACE_HEIGHT = 400;
const COLUMNS = 6;

const REPOSITORY_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TILE_DIR = join(REPOSITORY_ROOT, 'src/assets/tiles');
const SPRITE_FILE = join(REPOSITORY_ROOT, 'src/assets/tile-sprite.svg');

/** Writes the sprite sheet and returns how many tile views it holds. */
export function writeTileSprite() {
  writeFileSync(SPRITE_FILE, buildSprite());
  return FACES.length;
}

function buildSprite() {
  const rows = Math.ceil(FACES.length / COLUMNS);
  const width = COLUMNS * FACE_WIDTH;
  const height = rows * FACE_HEIGHT;
  const clips = [];
  const views = [];
  const cells = [];
  FACES.forEach(([tile, file], index) => {
    const x = (index % COLUMNS) * FACE_WIDTH;
    const y = Math.floor(index / COLUMNS) * FACE_HEIGHT;
    const body = namespaceIds(faceBody(file), tile);
    // The clip reproduces the root viewport of the standalone face, which
    // trims artwork that extends past its 300x400 cell.
    clips.push(
      `<clipPath id="clip-${tile}"><rect x="${x}" y="${y}" width="${FACE_WIDTH}" height="${FACE_HEIGHT}"/></clipPath>`,
    );
    views.push(
      `<view id="tile-${tile}" viewBox="${x} ${y} ${FACE_WIDTH} ${FACE_HEIGHT}"/>`,
    );
    cells.push(
      `<g clip-path="url(#clip-${tile})"><g transform="translate(${x} ${y})">${body}</g></g>`,
    );
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${FACE_WIDTH}" height="${FACE_HEIGHT}" viewBox="0 0 ${width} ${height}">`,
    `<defs>${clips.join('')}</defs>`,
    ...views,
    ...cells,
    '</svg>',
    '',
  ].join('\n');
}

/** Inner markup of one face SVG; its root viewport attrs are re-created per cell. */
function faceBody(file) {
  const source = readFileSync(join(TILE_DIR, `${file}.svg`), 'utf8').trim();
  const paired = source.match(/^<svg\b[^>]*>([\s\S]*)<\/svg>$/);
  if (paired) {
    return paired[1] ?? '';
  }
  if (/^<svg\b[^>]*\/>$/.test(source)) {
    return '';
  }
  throw new Error(`${file}.svg: unexpected root element`);
}

/**
 * Prefixes ids and their in-document references with the tile notation, so
 * faces that reuse ids (`pin1`, `pin2` and `sou1` all define `a`) stay separate.
 */
function namespaceIds(body, tile) {
  const prefix = `tile-${tile}-`;
  return body
    .replace(/\bid="([^"]+)"/g, (_match, id) => `id="${prefix}${id}"`)
    .replace(
      /\b(xlink:href|href)="#([^"]+)"/g,
      (_match, attribute, id) => `${attribute}="#${prefix}${id}"`,
    );
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const count = writeTileSprite();
  console.log(`Wrote ${String(count)} tile views to ${SPRITE_FILE}`);
}
