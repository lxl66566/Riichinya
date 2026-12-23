#!/usr/bin/env node
/**
 * Prints random legal winning hands for browser testing, with the exact tile
 * click order, the situation controls and the score the app must reproduce.
 *
 * Usage: node scripts/random-hand.mjs --seeds 1,2,3 [--rule yonma|sanma]
 *        node scripts/random-hand.mjs --seed 42 [--rule sanma]
 */
import { createServer } from 'vite';

function expandSeeds(args) {
  if (args.seed !== undefined) {
    return [Number(args.seed)];
  }
  if (args.seeds !== undefined) {
    return args.seeds.split(',').map(Number);
  }
  return [Date.now() % 100000];
}

function parseArgs(argv) {
  const args = { rule: undefined, seed: undefined, seeds: undefined };
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    const value = argv[index + 1];
    if ((flag === '--seed' || flag === '--seeds') && value !== undefined) {
      args[flag.slice(2)] = value;
      index += 1;
    } else if (flag === '--rule' && (value === 'yonma' || value === 'sanma')) {
      args.rule = value;
      index += 1;
    } else {
      throw new Error(`Unknown or incomplete argument: ${String(flag)}`);
    }
  }
  return args;
}

function relationLabel(
  seatRelation,
  seatRelationLabel,
  seatWind,
  from,
  rule,
  seatLabel,
) {
  return `${seatRelationLabel(seatRelation(seatWind, from, rule), 'zh')} ${seatLabel(from, 'zh')}`;
}

function summarize(hand, terms, seats, zhMessages) {
  const { expected, input } = hand;
  const tiles = [...input.closedTiles, input.winningTile];
  const seatsForRule = seats.seatsFor(hand.rule);
  const playerNames = seatsForRule.map(
    (_, index) => `玩家${String(index + 1)}`,
  );
  const seatPlayers = Object.fromEntries(
    seatsForRule.map((seat, index) => [seat, playerNames[index]]),
  );
  const chips = [
    input.ippatsu && zhMessages.ippatsu,
    input.haitei && zhMessages.specialHaitei,
    input.houtei && zhMessages.specialHoutei,
    input.chankan && zhMessages.specialChankan,
    input.rinshan && zhMessages.specialRinshan,
    input.tenhou && zhMessages.specialTenhou,
    input.chiihou && zhMessages.specialChiihou,
  ].filter(Boolean);
  return {
    controls: {
      chips,
      discarderOption:
        input.from === undefined
          ? null
          : relationLabel(
              seats.seatRelation,
              terms.seatRelationLabel,
              input.seatWind,
              input.from,
              hand.rule,
              terms.seatLabel,
            ),
      doraIndicators: input.doraIndicators.map(tile =>
        terms.tileName(tile, 'zh'),
      ),
      honba: input.honba,
      kita: input.kita,
      riichi: input.doubleRiichi
        ? zhMessages.riichiDouble
        : input.riichi
          ? zhMessages.riichi
          : zhMessages.riichiNone,
      riichiSticks: input.riichiSticks,
      roundWind: terms.seatLabel(input.roundWind, 'zh'),
      rule: zhMessages.ruleName(hand.rule),
      seatWind: terms.seatLabel(input.seatWind, 'zh'),
      uraIndicators: input.uraIndicators.map(tile =>
        terms.tileName(tile, 'zh'),
      ),
      winMethod: terms.winMethodLabel(input.winMethod, 'zh'),
    },
    expected: {
      alternatives: expected.alternatives.map(alt => ({
        headline: alt.limit
          ? terms.limitLabel(alt.limit, 'zh')
          : `${String(alt.fu)}符 ${String(alt.han)}翻`,
        receipt: alt.receipt,
        yaku: alt.yaku.map(hit => terms.yakuName(hit.name, 'zh')),
      })),
      dora: expected.dora,
      fu: expected.fu,
      han: expected.han,
      headline: expected.limit
        ? terms.limitLabel(expected.limit, 'zh')
        : `${String(expected.fu)}符 ${String(expected.han)}翻`,
      limit: expected.limit ?? null,
      payment: expected.payment,
      playerDeltas: Object.fromEntries(
        seatsForRule.map((seat, index) => [
          playerNames[index],
          expected.seatDeltas[seat],
        ]),
      ),
      receipt: expected.payment.totalReceipt,
      seatDeltas: expected.seatDeltas,
      yaku: expected.yaku.map(hit => ({
        han: hit.han,
        label: terms.yakuName(hit.name, 'zh'),
        limit: hit.limit ?? null,
      })),
    },
    hand: {
      clicks: tiles.map(tile => terms.tileName(tile, 'zh')),
      closedTiles: input.closedTiles,
      notation: hand.notation,
      paletteClicks: tiles.map(tile =>
        terms.tileName(tile.startsWith('0') ? `5${tile[1]}` : tile, 'zh'),
      ),
      redToggles: tiles
        .filter(tile => tile.startsWith('0'))
        .map(tile => ({
          paletteLabel: terms.tileName(`5${tile[1]}`, 'zh'),
          redLabel: terms.tileName(tile, 'zh'),
        })),
      winningTile: input.winningTile,
      winningTileLabel: terms.tileName(input.winningTile, 'zh'),
    },
    rule: hand.rule,
    seed: hand.seed,
    sessionSetup: {
      dealer: playerNames[0],
      discarderPlayer:
        input.from === undefined ? null : seatPlayers[input.from],
      honba: input.honba,
      players: playerNames,
      roundWind: terms.seatLabel(input.roundWind, 'zh'),
      rule: zhMessages.ruleName(hand.rule),
      seatPlayers,
      winnerPlayer: seatPlayers[input.seatWind],
    },
  };
}

const args = parseArgs(process.argv.slice(2));
const server = await createServer({
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true },
});
try {
  const randomHand = await server.ssrLoadModule('/src/core/random-hand.ts');
  const terms = await server.ssrLoadModule('/src/i18n/terms.ts');
  const seats = await server.ssrLoadModule(
    '/src/pages/calculator/input/seats.ts',
  );
  const zh = await server.ssrLoadModule('/src/i18n/zh.ts');
  const zhMessages = zh.zh;
  const options = args.rule === undefined ? {} : { rule: args.rule };
  const results = expandSeeds(args).map(seed =>
    summarize(
      randomHand.generateRandomHand(seed, options),
      terms,
      seats,
      zhMessages,
    ),
  );
  console.log(
    JSON.stringify(results.length === 1 ? results[0] : results, null, 2),
  );
} finally {
  await server.close();
}
