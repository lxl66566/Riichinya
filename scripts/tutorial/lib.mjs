/**
 * Shared helpers for the usage tutorial images.
 *
 * A scene script drives the running app at a phone viewport, captures the
 * screenshot, then hands that screenshot to `compose` which stacks annotation
 * layers on top and writes a JPEG into `docs/tutorial/`.
 *
 * App screenshots are taken at DPR 6 so the magnifier lens stays sharp when it
 * enlarges a region, while the composed canvas is 390x844 CSS pixels at DPR 3
 * (1170x2532), the portrait ratio of a phone screen.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../..',
);

/** Phone viewport shared by app capture and composition. */
export const VIEWPORT = { height: 844, width: 390 };
/** Pixel density of the composed output image. */
const CANVAS_DPR = 3;
/** Pixel density of the raw app capture; extra pixels feed the zoom lens. */
const CAPTURE_DPR = 6;

export const APP_URL = process.env.TUTORIAL_APP_URL ?? 'http://127.0.0.1:4321/';
export const OUTPUT_DIR = path.join(ROOT, 'docs/tutorial');

/** Screenshot of the current app viewport, as a PNG buffer. */
export async function capture(page) {
  return page.screenshot({ type: 'png' });
}

/**
 * Composes a tutorial image from the raw app screenshot and the overlay
 * description, then writes it to `docs/tutorial/<name>.jpg`.
 *
 * Overlay fields (all optional except `name` and `shot`):
 * - `scrim`: opacity of the dimming layer covering everything outside the
 *   spotlights; defaults to 0.54.
 * - `spotlights`: `[{ x, y, w, h, r, ring }]` regions kept bright. A rounded
 *   focus frame is drawn around each unless `ring: false`.
 * - `lenses`: `[{ cx, cy, d, focus: { x, y }, zoom, connector: { from, curve } }]`
 *   circular magnifier bubbles. `focus` is the screenshot point centred in the
 *   lens; `connector.from` draws a dotted curve from that target to the lens.
 * - `connectors`: `[{ from: { x, y }, to: { x, y }, curve }]` standalone dotted
 *   curves between two screenshot points.
 * - `cards`: `[{ x, y, w, step, total, title, body }]` dark glass caption cards.
 *   `body` is HTML; wrap highlighted words in `<b>`.
 * - `marks`: `[{ type: 'tap', x, y }]`, `[{ type: 'swipe', points, ... }]` and
 *   `[{ type: 'badge', x, y, text }]` gesture and callout markers.
 * - `extraHtml` / `extraSvg`: raw layers appended to the stage / SVG canvas.
 */
export async function compose(config) {
  const dataUrl = await shotDataUrl(config.shot);
  const html = renderHtml(config, dataUrl);
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      deviceScaleFactor: CANVAS_DPR,
      viewport: VIEWPORT,
    });
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    const file = path.join(OUTPUT_DIR, `${config.name}.jpg`);
    await page.screenshot({
      path: file,
      quality: config.quality ?? 92,
      type: 'jpeg',
    });
    return file;
  } finally {
    await browser.close();
  }
}

/**
 * Runs steps one after another. Concurrent UI actions on one page race for
 * focus and controlled inputs, so steps that edit the form stay sequential.
 */
export async function runInOrder(steps) {
  await steps.reduce(
    (previous, step) => previous.then(step),
    Promise.resolve(),
  );
}

/**
 * Launches the app in a phone-sized context, runs `run(page)` and closes the
 * browser. The context is fresh and blocks service workers so repeated runs
 * start from empty storage and never serve cached assets.
 */
export async function withApp(run, options = {}) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      colorScheme: options.colorScheme ?? 'light',
      deviceScaleFactor: CAPTURE_DPR,
      hasTouch: true,
      isMobile: true,
      locale: 'zh-CN',
      serviceWorkers: 'block',
      viewport: VIEWPORT,
    });
    const page = await context.newPage();
    return await run(page);
  } finally {
    await browser.close();
  }
}

/** Writes raw bytes (e.g. a card inset or debug capture) to the output dir. */
export async function writeOutput(name, data) {
  const file = path.join(OUTPUT_DIR, name);
  await writeFile(file, data);
  return file;
}

/** Quadratic dotted curve between two points, bent sideways by `curve`. */
function curvePath(from, to, curve, className) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
  const normal = { x: -dy / length, y: dx / length };
  const ctrl = { x: mid.x + normal.x * curve, y: mid.y + normal.y * curve };
  return `<path class="${className}" d="M ${round(from.x)} ${round(from.y)} Q ${round(ctrl.x)} ${round(ctrl.y)} ${round(to.x)} ${round(to.y)}" /><circle cx="${round(from.x)}" cy="${round(from.y)}" r="2.6" fill="#FFCF63" stroke="rgba(255,255,255,.9)" stroke-width="0.9" />`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function markHtmlFor(mark) {
  if (mark.type !== 'badge') {
    return '';
  }
  const size = 18;
  return `<div style="position:absolute;left:${mark.x - size / 2}px;top:${mark.y - size / 2}px;width:${size}px;height:${size}px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;color:#1c1608;background:linear-gradient(150deg,#FFE4A6,#FFC24B);border:1.4px solid rgba(255,255,255,.95);box-shadow:0 4px 12px rgba(0,0,0,.38), 0 0 14px rgba(255,207,99,.6);">${escapeHtml(mark.text)}</div>`;
}

function markSvgFor(marks) {
  return marks
    .map(mark => {
      if (mark.type === 'tap') {
        const size = mark.size ?? 1;
        return `<g transform="translate(${mark.x} ${mark.y}) scale(${size})">
          <circle r="21" fill="rgba(255,207,99,.14)" stroke="rgba(255,207,99,.42)" stroke-width="1" />
          <circle r="13" fill="rgba(255,255,255,.10)" stroke="rgba(255,255,255,.78)" stroke-width="1.1" />
          <circle r="5.2" fill="#fff" filter="url(#markGlow)" />
        </g>`;
      }
      if (mark.type === 'swipe') {
        const points = mark.points ?? [];
        if (points.length < 2) {
          return '';
        }
        const first = points[0];
        const last = points[points.length - 1];
        const gradientId = `swipe-${Math.round(first[0])}-${Math.round(first[1])}`;
        const middle = points[Math.floor((points.length - 1) / 2)];
        const d = smoothPath(points);
        return `<defs>
          <linearGradient id="${gradientId}" gradientUnits="userSpaceOnUse" x1="${first[0]}" y1="${first[1]}" x2="${last[0]}" y2="${last[1]}">
            <stop offset="0" stop-color="#FFD27A" stop-opacity="0.05" />
            <stop offset="0.35" stop-color="#FFD27A" stop-opacity="0.55" />
            <stop offset="1" stop-color="#FFE7AE" stop-opacity="1" />
          </linearGradient>
        </defs>
        <path d="${d}" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="7" stroke-linecap="round" filter="url(#inkShadow)" />
        <path d="${d}" fill="none" stroke="url(#${gradientId})" stroke-width="3.4" stroke-linecap="round" filter="url(#markGlow)" />
        <circle cx="${first[0]}" cy="${first[1]}" r="4" fill="rgba(255,231,174,.8)" stroke="rgba(255,255,255,.65)" stroke-width="0.9" />
        <circle cx="${middle[0]}" cy="${middle[1]}" r="2.2" fill="rgba(255,240,200,.9)" />
        <g transform="translate(${last[0]} ${last[1]})">
          <circle r="17" fill="rgba(255,207,99,.16)" stroke="rgba(255,207,99,.5)" stroke-width="1" />
          <circle r="9.5" fill="rgba(255,255,255,.9)" filter="url(#markGlow)" />
          <circle r="4.5" fill="#fff" />
        </g>`;
      }
      return '';
    })
    .join('');
}

function renderHtml(config, dataUrl) {
  const width = VIEWPORT.width;
  const height = VIEWPORT.height;
  const scrim = config.scrim ?? 0.54;
  const spotlights = config.spotlights ?? [];
  const lenses = config.lenses ?? [];
  const connectors = config.connectors ?? [];
  const cards = config.cards ?? [];
  const marks = config.marks ?? [];

  const spotRects = spotlights
    .map(
      spot =>
        `<rect x="${spot.x}" y="${spot.y}" width="${spot.w}" height="${spot.h}" rx="${spot.r ?? 14}" fill="#000" filter="url(#spotBlur)"/>`,
    )
    .join('');

  const rings = spotlights
    .filter(spot => spot.ring !== false)
    .map(
      spot =>
        `<rect x="${spot.x}" y="${spot.y}" width="${spot.w}" height="${spot.h}" rx="${spot.r ?? 14}" fill="none" stroke="#FFCF63" stroke-width="2.4" filter="url(#ringGlow)"/>` +
        `<rect x="${spot.x + 1.2}" y="${spot.y + 1.2}" width="${Math.max(0, spot.w - 2.4)}" height="${Math.max(0, spot.h - 2.4)}" rx="${Math.max(0, (spot.r ?? 14) - 1.2)}" fill="none" stroke="rgba(255,255,255,.72)" stroke-width="0.8"/>`,
    )
    .join('');

  const lensLines = lenses
    .filter(item => item.connector)
    .map(item => {
      const { curve = 16, from } = item.connector;
      return curvePath(
        { x: from.x, y: from.y },
        { x: item.cx, y: item.cy },
        curve,
        `lens-line ${item.connector.tone ?? ''}`,
      );
    })
    .join('');

  const standaloneLines = connectors
    .map(line =>
      curvePath(
        line.from,
        line.to,
        line.curve ?? 14,
        `lens-line ${line.tone ?? ''}`,
      ),
    )
    .join('');

  const lensHtml = lenses
    .map(item => {
      const d = item.d ?? 150;
      const zoom = item.zoom ?? 2.2;
      const focus = item.focus;
      const bgX = d / 2 - focus.x * zoom;
      const bgY = d / 2 - focus.y * zoom;
      const sizeX = width * zoom;
      const sizeY = height * zoom;
      return `<div class="lens" style="left:${item.cx - d / 2}px;top:${item.cy - d / 2}px;width:${d}px;height:${d}px;background-image:url(${dataUrl});background-size:${sizeX}px ${sizeY}px;background-position:${bgX}px ${bgY}px;"></div>`;
    })
    .join('');

  const cardHtml = cards
    .map(card => {
      const kicker = card.step
        ? `<div class="kicker"><span class="dot"></span><span>STEP ${escapeHtml(card.step)}${card.total ? ` / ${escapeHtml(card.total)}` : ''}</span></div>`
        : '';
      return `<div class="card" style="left:${card.x}px;top:${card.y}px;width:${card.w}px;">${kicker}<h3>${card.title}</h3><div class="body">${card.body}</div></div>`;
    })
    .join('');

  const markHtml = marks.map(markHtmlFor).join('');

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${width}px; height: ${height}px; overflow: hidden; background: #0d1210; }
  body { font-family: "Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Noto Sans SC", sans-serif; -webkit-font-smoothing: antialiased; }
  .stage { position: relative; width: ${width}px; height: ${height}px; overflow: hidden; }
  .shot { position: absolute; inset: 0; width: ${width}px; height: ${height}px; display: block; }
  .fx { position: absolute; inset: 0; width: ${width}px; height: ${height}px; }
  .lens {
    position: absolute; border-radius: 50%; background-repeat: no-repeat;
    border: 2.5px solid rgba(255,255,255,.96);
    box-shadow: 0 0 0 1.3px rgba(255,207,99,.95), 0 14px 30px rgba(0,0,0,.48), 0 0 26px rgba(255,207,99,.25), inset 0 0 12px rgba(0,0,0,.16);
  }
  .lens::after {
    content: ''; position: absolute; inset: 0; border-radius: 50%;
    background: radial-gradient(120% 95% at 28% 16%, rgba(255,255,255,.20), rgba(255,255,255,0) 46%);
  }
  .card {
    position: absolute; border-radius: 16px; padding: 13px 15px 14px; color: #fff;
    background: linear-gradient(158deg, rgba(24,34,29,.93) 0%, rgba(10,16,13,.95) 100%);
    border: 1px solid rgba(255,255,255,.14);
    box-shadow: 0 16px 36px rgba(0,0,0,.42), inset 0 1px 0 rgba(255,255,255,.14);
    backdrop-filter: blur(10px);
  }
  .card .kicker {
    display: flex; align-items: center; gap: 6px; margin-bottom: 5px;
    font-size: 9.5px; font-weight: 700; letter-spacing: .16em; color: #FFD27A;
  }
  .card .kicker .dot { width: 4px; height: 4px; border-radius: 50%; background: #FFD27A; box-shadow: 0 0 8px rgba(255,210,122,.95); }
  .card h3 { margin: 0 0 6px; font-size: 17px; font-weight: 700; line-height: 1.25; letter-spacing: .01em; }
  .card .body { font-size: 12px; line-height: 1.68; color: rgba(255,255,255,.82); }
  .card .body p + p { margin-top: 4px; }
  .card .body b, .card .body strong { color: #FFD98A; font-weight: 700; }
  .lens-line { fill: none; stroke: #FFE2A3; stroke-width: 1.25; stroke-dasharray: 0.2 4.6; stroke-linecap: round; filter: drop-shadow(0 1px 2px rgba(0,0,0,.5)); }
</style>
</head>
<body>
  <div class="stage">
    <img class="shot" src="${dataUrl}" alt="" />
    <svg class="fx" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <defs>
        <filter id="spotBlur" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <mask id="spotMask">
          <rect width="${width}" height="${height}" fill="#fff" />
          ${spotRects}
        </mask>
        <filter id="ringGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="0" stdDeviation="3.4" flood-color="#FFC24B" flood-opacity="0.9" />
          <feDropShadow dx="0" dy="6" stdDeviation="7" flood-color="#000000" flood-opacity="0.28" />
        </filter>
        <filter id="markGlow" x="-60%" y="-60%" width="220%" height="220%">
          <feDropShadow dx="0" dy="0" stdDeviation="4" flood-color="#FFC24B" flood-opacity="0.75" />
        </filter>
        <filter id="inkShadow" x="-60%" y="-60%" width="220%" height="220%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-color="#000000" flood-opacity="0.45" />
        </filter>
      </defs>
      <rect width="${width}" height="${height}" fill="rgba(7,12,10,${scrim})" mask="url(#spotMask)" />
      <g>${rings}</g>
      <g>${standaloneLines}${lensLines}</g>
      <g>${markSvgFor(marks)}</g>
      ${config.extraSvg ?? ''}
    </svg>
    ${lensHtml}
    ${markHtml}
    ${cardHtml}
    ${config.extraHtml ?? ''}
  </div>
</body>
</html>`;
}

function round(value) {
  return Math.round(value * 100) / 100;
}

async function shotDataUrl(shot) {
  const bytes = typeof shot === 'string' ? await readFile(shot) : shot;
  if (!Buffer.isBuffer(bytes)) {
    throw new TypeError('compose() expects a screenshot Buffer or file path');
  }
  return `data:image/png;base64,${bytes.toString('base64')}`;
}

/** Smooth open path through a list of points. */
function smoothPath(points) {
  if (points.length < 2) {
    return '';
  }
  const first = points[0];
  let d = `M ${round(first[0])} ${round(first[1])}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const mid = [(current[0] + next[0]) / 2, (current[1] + next[1]) / 2];
    d += ` Q ${round(current[0])} ${round(current[1])} ${round(mid[0])} ${round(mid[1])}`;
  }
  const last = points[points.length - 1];
  d += ` L ${round(last[0])} ${round(last[1])}`;
  return d;
}
