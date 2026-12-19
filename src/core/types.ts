/**
 * Domain contract shared by the scoring engine, the calculator UI and the
 * session store. Tile notation is the MPSZ-style string union from
 * `riichi-score`: '0m'/'1m'..'9m', '1p'..'9p', '1s'..'9s', '1z'..'7z'
 * (east, south, west, north, haku, hatsu, chun). '0m'/'0p'/'0s' is a red five.
 */
import type {
  FuReason,
  Limit,
  MahjongTile,
  StandardGroup,
  StandardPair,
  WaitType,
  YakuName,
} from 'riichi-score';

export type Direction = 'east' | 'north' | 'south' | 'west';
export interface DoraCount {
  aka: number;
  dora: number;
  kita: number;
  total: number;
  ura: number;
}
export interface FuEntry {
  reason: FuReason;
  value: number;
}
export interface HandInput {
  chankan: boolean;
  chiihou: boolean;
  /** Concealed tiles without the winning tile; red fives as '0m'/'0p'/'0s'. */
  closedTiles: Tile[];
  doraIndicators: Tile[];
  doubleRiichi: boolean;
  /** Seat that discarded the winning tile; absent for a tsumo win. */
  from?: Direction;
  haitei: boolean;
  honba: number;
  houtei: boolean;
  ippatsu: boolean;
  /** Declared 北 tiles in sanma. They add dora without changing the hand. */
  kita: number;
  melds: MeldInput[];
  riichi: boolean;
  riichiSticks: number;
  rinshan: boolean;
  roundWind: Direction;
  rule: RuleKind;
  rules: RuleOptions;
  seatWind: Direction;
  tenhou: boolean;
  uraIndicators: Tile[];
  winMethod: WinMethod;
  winningTile: Tile;
  /** False while the calculator has no winning tile picked yet. */
  winningTileSet?: boolean;
}

export type LimitId =
  | 'baiman'
  | 'haneman'
  | 'mangan'
  | 'sanbaiman'
  | 'yakuman'
  | Exclude<Limit, 'yakuman'>;

export interface MeldInput {
  /** Index into `tiles` of the called tile. Absent for `ankan`. */
  calledIndex?: number;
  /** Seat the called tile came from. Absent for `ankan`. */
  from?: Direction;
  kind: MeldKind;
  /** Ascending tile order, red fives as '0m'/'0p'/'0s'. */
  tiles: Tile[];
}

/** Meld types as presented in the UI; kan variants are explicit. */
export type MeldKind = 'ankan' | 'chi' | 'daiminkan' | 'pon' | 'shouminkan';

/**
 * Ron: `ron.amount` is the discarder's total payment, which includes honba.
 * Tsumo: `tsumo` holds each payer's total, which includes honba.
 */
export interface Payment {
  /** Amount the winner receives from other players' payments, before the stick pot. */
  fromPlayers: number;
  kind: WinMethod;
  riichiStickBonus: number;
  ron?: { amount: number; from: Direction };
  /** fromPlayers + stick pot. */
  totalReceipt: number;
  tsumo?: { fromDealer: number; fromEachNonDealer: number };
}

export type RuleKind = 'sanma' | 'yonma';

/**
 * Local rule switches, mirroring `Ruleset` in `riichi-score`. The 雀魂 preset
 * lives in `src/core/rules.ts`.
 */
export interface RuleOptions {
  doubleWindPairFu: 2 | 4;
  doubleYakuman: {
    daisuushii: boolean;
    junseiChuuren: boolean;
    kokushi13Wait: boolean;
    suuankouTanki: boolean;
  };
  kansaiChiitoitsu: boolean;
  kazoeYakuman: boolean;
  kiriageMangan: boolean;
  openPinfuMinimumFu: 20 | 30;
  openTanyao: boolean;
}

export interface ScoreInterpretation {
  basicPoints: number;
  dora: DoraCount;
  fu: number;
  fuEntries: FuEntry[];
  groups?: StandardGroup[];
  han: number;
  isStandardHand: boolean;
  limit?: LimitId;
  pair?: StandardPair;
  payment: Payment;
  rawFu: number;
  tiles?: Tile[];
  waitType: WaitType;
  yaku: YakuHit[];
  yakuHan: number;
}

export interface ScoreResult {
  best?: ScoreInterpretation;
  errors: string[];
  /** Interpretations sorted by payout, best first. */
  interpretations: ScoreInterpretation[];
  valid: boolean;
}

/** Score delta per seat for a scored hand, ready to be applied to a session. */
export type SeatDeltas = Record<Direction, number>;

export type Tile = MahjongTile;

export type WinMethod = 'ron' | 'tsumo';

export interface YakuHit {
  /** Han as printed in yaku tables: 13 for a single yakuman, 26 for a double. */
  han: number;
  /** Set for yakuman entries; the payout multiplier is derived from it. */
  limit?: Limit;
  name: YakuName;
}
