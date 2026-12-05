#!/usr/bin/env node
/**
 * Regenerates `src/core/__fixtures__/kobalab-oracle.json` from the frozen
 * expectations shipped by @kobalab/majiang-core (MIT).
 *
 * The fixture is committed, so this script is a maintenance tool rather than
 * part of the build or test run. Cases come from `test/data/hule.json`, whose
 * 10000 entries were produced by kobalab under its default rules (`lib/rule.js`):
 * kuitan, aka dora in every suit, double yakuman, stacked yakuman, kazoe yakuman,
 * +4 fu for a double-wind pair, 30 fu for open pinfu, and no kiriage mangan.
 * Our 雀魂 preset (`SOUL_RULES`) reproduces those switches, so expectations are
 * compared as-is. Cases a preset cannot express are counted in `skipped`.
 *
 * The library is four-player only: `lib/hule.js` builds a four-seat `fenpei`,
 * pays a dealer tsumo as three shares, charges 300 per honba and has no 抜き北,
 * so the fixture cannot carry sanma cases. Their payments live in
 * `src/core/payments.test.ts` (see todograph `sanma-oracle`).
 *
 * Sampling is deterministic: every 30th case, plus every case that is a
 * yakuman or scores 11+ han. Keeping the fixture near 300 cases keeps the test
 * fast while covering ordinary, high-han and limit hands.
 *
 * Notation is parsed with kobalab's own `lib/shoupai.js` (plain CommonJS, no
 * dependencies), so this script must read a checkout. Point `KOBALAB_MAJIANG_CORE`
 * at an existing clone, or let it clone into the OS temp directory; either
 * checkout is moved to `KOBALAB_COMMIT`. Its `git rev-parse HEAD` is written to
 * the fixture, so a frozen expectation set always names the code producing it.
 *
 * Usage: node scripts/fetch-kobalab-oracle.mjs
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KOBALAB_REPOSITORY = 'https://github.com/kobalab/majiang-core.git';
/** Pinned upstream commit; the fixture records the clone's `HEAD` for it. */
const KOBALAB_COMMIT = '7e964296dd8eb5ff5a32f8182acdc6a0c2a81cbb';
const KOBALAB_CLONE =
  process.env.KOBALAB_MAJIANG_CORE ?? join(tmpdir(), 'kobalab-majiang-core');
const SAMPLE_STEP = 30;
const HIGH_HAN = 11;
const QUADRUPLE_YAKUMAN = 8000 * 4;

/** 雀魂 段位戦 preset; kept in sync with `SOUL_RULES` by the oracle test. */
const RULE_OPTIONS = {
  doubleWindPairFu: 4,
  doubleYakuman: {
    daisuushii: true,
    junseiChuuren: true,
    kokushi13Wait: true,
    suuankouTanki: true,
  },
  kansaiChiitoitsu: false,
  kazoeYakuman: true,
  kiriageMangan: false,
  openPinfuMinimumFu: 30,
  openTanyao: true,
};

const REPOSITORY_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE_PATH = join(
  REPOSITORY_ROOT,
  'src/core/__fixtures__/kobalab-oracle.json',
);

const SEATS = ['east', 'south', 'west', 'north'];
const SUITS = ['m', 'p', 's', 'z'];
const MARKER_OFFSET = { '+': 1, '-': 3, '=': 2 };
const LIMIT_LABELS = [
  'yakuman',
  'double-yakuman',
  'triple-yakuman',
  'quadruple-yakuman',
];

/**
 * Fields identical to these are dropped from each case's `input`; the test
 * merges them back. Keeping the common case small is what lets the fixture hold
 * several hundred hands.
 */
const INPUT_DEFAULTS = {
  chankan: false,
  chiihou: false,
  doraIndicators: [],
  doubleRiichi: false,
  haitei: false,
  honba: 0,
  houtei: false,
  ippatsu: false,
  kita: 0,
  melds: [],
  riichi: false,
  riichiSticks: 0,
  rinshan: false,
  roundWind: 'east',
  rule: 'yonma',
  seatWind: 'east',
  tenhou: false,
  uraIndicators: [],
  winMethod: 'ron',
};

/** Basic points exactly as kobalab's `get_defen` derives them. */
function basicPointsOf(expected) {
  if (expected.damanguan !== null) return 8000 * expected.damanguan;
  const { fanshu, fu } = expected;
  if (fanshu >= 13) return 8000;
  if (fanshu >= 11) return 6000;
  if (fanshu >= 8) return 4000;
  if (fanshu >= 6) return 3000;
  if (fanshu >= 5) return 2000;
  return Math.min(fu * 2 ** (fanshu + 2), 2000);
}

/** Concealed tiles of `shoupai`, the winning tile excluded when self-drawn. */
function closedTilesOf(shoupai, winningTile, isTsumo) {
  const counts = {
    m: [...shoupai._bingpai.m],
    p: [...shoupai._bingpai.p],
    s: [...shoupai._bingpai.s],
    z: [...shoupai._bingpai.z],
  };
  if (isTsumo) {
    const suit = winningTile[1];
    const rank = Number(winningTile[0]);
    if (counts[suit]?.[rank] === undefined) {
      throw new Error(`Winning tile ${winningTile} has no count`);
    }
    counts[suit][rank]--;
    if (rank === 0) counts[suit][5]--;
  }
  return SUITS.flatMap(entry => expandCounts(entry, counts[entry]));
}

/** Drops fields a default `HandInput` already implies. */
function compactInput(input) {
  return Object.fromEntries(
    Object.entries(input).filter(
      ([key, value]) =>
        value !== undefined &&
        JSON.stringify(value) !== JSON.stringify(INPUT_DEFAULTS[key]),
    ),
  );
}

function ensureCheckout() {
  if (!existsSync(join(KOBALAB_CLONE, '.git'))) {
    mkdirSync(dirname(KOBALAB_CLONE), { recursive: true });
    execFileSync(
      'git',
      [
        'clone',
        '--quiet',
        '--filter=blob:none',
        KOBALAB_REPOSITORY,
        KOBALAB_CLONE,
      ],
      { stdio: 'inherit' },
    );
  }
  if (headCommit() !== KOBALAB_COMMIT) {
    execFileSync(
      'git',
      ['-C', KOBALAB_CLONE, 'checkout', '--quiet', KOBALAB_COMMIT],
      { stdio: 'inherit' },
    );
  }
  const commit = headCommit();
  if (commit !== KOBALAB_COMMIT) {
    throw new Error(`clone at ${commit}, expected ${KOBALAB_COMMIT}`);
  }
  return { commit, huleData: join(KOBALAB_CLONE, 'test/data/hule.json') };
}

/** Tiles of one suit in ascending order, a red five printed as `0`. */
function expandCounts(suit, counts) {
  const tiles = [];
  if (suit !== 'z') {
    for (let index = 0; index < counts[0]; index++) tiles.push(`0${suit}`);
  }
  const ranks =
    suit === 'z' ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (const rank of ranks) {
    const red = suit !== 'z' && rank === 5 ? counts[0] : 0;
    for (let index = 0; index < counts[rank] - red; index++) {
      tiles.push(`${String(rank)}${suit}`);
    }
  }
  return tiles;
}

/** Commit the checkout currently holds; empty when `KOBALAB_CLONE` is no repo. */
function headCommit() {
  try {
    return execFileSync('git', ['-C', KOBALAB_CLONE, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return '';
  }
}

function isSampled(index, expected) {
  if (index % SAMPLE_STEP === 0) return true;
  if (expected.damanguan !== null) return true;
  return typeof expected.fanshu === 'number' && expected.fanshu >= HIGH_HAN;
}

function limitOf(expected, basicPoints) {
  if (expected.damanguan !== null) {
    return LIMIT_LABELS[Math.min(expected.damanguan, LIMIT_LABELS.length) - 1];
  }
  if (basicPoints === 8000) return 'yakuman';
  if (basicPoints === 6000) return 'sanbaiman';
  if (basicPoints === 4000) return 'baiman';
  if (basicPoints === 3000) return 'haneman';
  if (basicPoints === 2000) return 'mangan';
  return null;
}

function main() {
  const { commit, huleData } = ensureCheckout();
  const Shoupai = createRequire(import.meta.url)(
    join(KOBALAB_CLONE, 'lib/shoupai.js'),
  );
  const cases = [];
  const skipped = {};

  function skip(reason) {
    skipped[reason] = (skipped[reason] ?? 0) + 1;
  }

  for (const [index, entry] of JSON.parse(
    readFileSync(huleData, 'utf8'),
  ).entries()) {
    if (!isSampled(index, entry.out)) continue;
    const basicPoints = basicPointsOf(entry.out);
    if (basicPoints > QUADRUPLE_YAKUMAN) {
      skip('stacked yakuman beyond quadruple');
      continue;
    }
    let input;
    try {
      input = translateCase(entry, Shoupai);
    } catch (error) {
      skip(`unrepresentable: ${error.message}`);
      continue;
    }
    const { damanguan, defen, fanshu, fu } = entry.out;
    cases.push({
      expected: {
        basicPoints,
        fu: damanguan === null ? fu : null,
        han: damanguan === null ? fanshu : null,
        limit: limitOf(entry.out, basicPoints),
        points: defen,
      },
      id: index,
      input: compactInput(input),
    });
  }

  mkdirSync(dirname(FIXTURE_PATH), { recursive: true });
  // One case per line keeps the generated file compact and diffable;
  // `.oxfmtrc.json` excludes the fixture directory from formatting.
  const lines = cases.map(entry => JSON.stringify(entry));
  const header = JSON.stringify({ commit, ruleOptions: RULE_OPTIONS, skipped });
  writeFileSync(
    FIXTURE_PATH,
    `{"cases":[\n${lines.join(',\n')}\n],"source":${JSON.stringify(
      KOBALAB_REPOSITORY,
    )},${header.slice(1)}\n`,
  );
  console.log(
    `Wrote ${String(cases.length)} cases from ${commit} to ${FIXTURE_PATH} ` +
      `(${JSON.stringify(skipped)} skipped).`,
  );
}

/** Kobalab marks a call with the seat offset relative to the winner. */
function seatAfter(seat, marker) {
  const offset = MARKER_OFFSET[marker];
  if (offset === undefined) throw new Error(`Unknown call marker: ${marker}`);
  return SEATS[(SEATS.indexOf(seat) + offset) % SEATS.length];
}

/** Ascending copy, a red five directly before the plain five it stands for. */
function sortTiles(tiles) {
  return tiles.toSorted((left, right) => {
    const bySuit = SUITS.indexOf(left[1]) - SUITS.indexOf(right[1]);
    if (bySuit !== 0) return bySuit;
    const rank = Number(left[0]) || 5;
    const otherRank = Number(right[0]) || 5;
    if (rank !== otherRank) return rank - otherRank;
    return Number(left[0]) - Number(right[0]);
  });
}

/** Kobalab writes suit first (`s9`); our tile union writes rank first (`9s`). */
function toOurTile(tile) {
  return `${tile[1]}${tile[0]}`;
}

function translateCase(entry, Shoupai) {
  const { rongpai, shoupai } = entry.in;
  const {
    baopai,
    fubaopai,
    hupai = {},
    jicun,
    menfeng,
    zhuangfeng,
  } = entry.in.param;
  const seat = SEATS[menfeng];
  const parsed = Shoupai.fromString(shoupai);
  const winMethod = rongpai ? 'ron' : 'tsumo';
  const winning = rongpai ? rongpai.slice(0, 2) : parsed._zimo;
  if (!winning) throw new Error(`No winning tile: ${shoupai}`);
  const winningTile = toOurTile(winning);

  return {
    chankan: hupai.qianggang === true,
    chiihou: hupai.tianhu === 2,
    closedTiles: closedTilesOf(parsed, winningTile, winMethod === 'tsumo'),
    doraIndicators: (baopai ?? []).map(toOurTile),
    doubleRiichi: hupai.lizhi === 2,
    from: rongpai ? seatAfter(seat, rongpai.at(-1)) : undefined,
    haitei: hupai.haidi === 1,
    honba: jicun.changbang,
    houtei: hupai.haidi === 2,
    ippatsu: hupai.yifa === true,
    kita: 0,
    melds: parsed._fulou.map(meld => translateMeld(meld, seat)),
    riichi: hupai.lizhi === 1,
    riichiSticks: jicun.lizhibang,
    rinshan: hupai.lingshang === true,
    roundWind: SEATS[zhuangfeng],
    rule: 'yonma',
    seatWind: seat,
    tenhou: hupai.tianhu === 1,
    uraIndicators: (fubaopai ?? []).map(toOurTile),
    winMethod,
    winningTile,
  };
}

/**
 * One kobalab meld string to our `MeldInput`. A chi marks the called tile, a
 * triplet marks its source after the three tiles, a daiminkan marks the source
 * before the fourth tile, and a shouminkan marks it after all four.
 */
function translateMeld(meld, seat) {
  const suit = meld[0];
  const marker = meld.match(/[-+=]/)?.[0];
  const digits = meld.slice(1).replace(/[-+=]/g, '');
  const tiles = sortTiles([...digits].map(rank => `${rank}${suit}`));
  const copies = new Set(tiles.map(tile => tile.replace(/^0/, '5')));

  if (tiles.length === 4 && copies.size === 1) {
    if (marker === undefined) return { kind: 'ankan', tiles };
    const addedTile = meld.at(-2);
    const calledTile =
      meld.at(-1) === marker ? addedTile : meld[meld.indexOf(marker) + 1];
    return {
      calledIndex: tiles.indexOf(`${calledTile}${suit}`),
      from: seatAfter(seat, marker),
      kind: meld.at(-1) === marker ? 'shouminkan' : 'daiminkan',
      tiles,
    };
  }

  if (tiles.length === 3 && copies.size === 1) {
    if (marker === undefined)
      throw new Error(`Triplet without a source: ${meld}`);
    return {
      calledIndex: 0,
      from: seatAfter(seat, marker),
      kind: 'pon',
      tiles,
    };
  }

  if (marker !== '-')
    throw new Error(`Chi must be called from kamicha: ${meld}`);
  const calledTile = `${meld[meld.indexOf('-') - 1]}${suit}`;
  return {
    calledIndex: tiles.indexOf(calledTile),
    from: seatAfter(seat, '-'),
    kind: 'chi',
    tiles,
  };
}

main();
