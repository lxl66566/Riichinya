/**
 * Situation flags (winds, riichi, special wins) and the consistency rules that
 * every patch has to satisfy.
 */
import type {
  Direction,
  HandInput,
  RuleKind,
  WinMethod,
} from '../../../core/types';
import { type HandState, clearHandInput } from './hand-state';
import { kamichaOf, seatsFor } from './seats';

export const MAX_HONBA = 10;
export const MAX_KITA = 4;
export const MAX_RIICHI_STICKS = 10;

export type RiichiMode = 'double' | 'none' | 'riichi';

export type SituationHint =
  | 'chankan-rinshan'
  | 'chiihou-dealer'
  | 'haitei-houtei'
  | 'ippatsu-tenhou'
  | 'riichi-tenhou'
  | 'tenhou-dealer';

export type SituationOption =
  | 'chankan'
  | 'chiihou'
  | 'haitei'
  | 'houtei'
  | 'ippatsu'
  | 'riichi'
  | 'rinshan'
  | 'tenhou';

export interface SituationOptionState {
  disabled: boolean;
  hint?: SituationHint;
}

export interface SituationPatch {
  chankan?: boolean;
  chiihou?: boolean;
  from?: Direction;
  haitei?: boolean;
  honba?: number;
  houtei?: boolean;
  ippatsu?: boolean;
  kita?: number;
  riichiMode?: RiichiMode;
  riichiSticks?: number;
  rinshan?: boolean;
  roundWind?: Direction;
  seatWind?: Direction;
  tenhou?: boolean;
  winMethod?: WinMethod;
}

/** Applies one situation change and the implications it forces. */
export function applySituationPatch(
  input: HandState,
  patch: SituationPatch,
): HandState {
  const {
    chankan,
    chiihou,
    from,
    haitei,
    honba,
    houtei,
    ippatsu,
    kita,
    riichiMode: mode,
    riichiSticks,
    rinshan,
    roundWind,
    seatWind,
    tenhou,
    winMethod,
  } = patch;
  const next: HandState = { ...input };
  if (chankan !== undefined) {
    next.chankan = chankan;
  }
  if (chiihou !== undefined) {
    next.chiihou = chiihou;
  }
  if (from !== undefined) {
    next.from = from;
  }
  if (haitei !== undefined) {
    next.haitei = haitei;
  }
  if (honba !== undefined) {
    next.honba = clamp(honba, 0, MAX_HONBA);
  }
  if (houtei !== undefined) {
    next.houtei = houtei;
  }
  if (ippatsu !== undefined) {
    next.ippatsu = ippatsu;
  }
  if (kita !== undefined) {
    next.kita = input.rule === 'sanma' ? clamp(kita, 0, MAX_KITA) : 0;
  }
  if (mode !== undefined) {
    next.doubleRiichi = mode === 'double';
    next.riichi = mode !== 'none';
  }
  if (riichiSticks !== undefined) {
    next.riichiSticks = clamp(riichiSticks, 0, MAX_RIICHI_STICKS);
  }
  if (rinshan !== undefined) {
    next.rinshan = rinshan;
  }
  if (roundWind !== undefined) {
    next.roundWind = roundWind;
  }
  if (seatWind !== undefined) {
    next.seatWind = seatWind;
  }
  if (tenhou !== undefined) {
    next.tenhou = tenhou;
  }
  if (winMethod !== undefined) {
    next.winMethod = winMethod;
  }
  return reconcile(next);
}

/** Resolves the consistency rules that every situation change must satisfy. */
export function reconcile(input: HandState): HandState {
  const next: HandState = { ...input };
  const seats = seatsFor(next.rule);
  if (!seats.includes(next.seatWind)) {
    next.seatWind = 'east';
  }
  if (!seats.includes(next.roundWind)) {
    next.roundWind = 'east';
  }
  if (next.tenhou) {
    next.chiihou = false;
  }
  if (next.tenhou || next.chiihou) {
    next.honba = 0;
  }
  if (next.rinshan) {
    next.chankan = false;
    next.haitei = false;
    next.houtei = false;
  }
  if (next.haitei) {
    next.houtei = false;
  }
  if (next.doubleRiichi) {
    next.riichi = true;
  }
  if (!next.riichi) {
    next.ippatsu = false;
  }
  next.honba = clamp(next.honba, 0, MAX_HONBA);
  next.riichiSticks = clamp(next.riichiSticks, 0, MAX_RIICHI_STICKS);
  next.kita = next.rule === 'sanma' ? clamp(next.kita, 0, MAX_KITA) : 0;
  const forcedTsumo =
    next.tenhou || next.chiihou || next.rinshan || next.haitei;
  const forcedRon = next.houtei || next.chankan;
  if (forcedTsumo) {
    next.winMethod = 'tsumo';
  } else if (forcedRon) {
    next.winMethod = 'ron';
  }
  if (next.winMethod === 'tsumo') {
    delete next.from;
  } else {
    next.from =
      next.from !== undefined &&
      seats.includes(next.from) &&
      next.from !== next.seatWind
        ? next.from
        : kamichaOf(next.seatWind, next.rule);
  }
  return next;
}

export function riichiMode(input: HandInput): RiichiMode {
  if (input.doubleRiichi) {
    return 'double';
  }
  return input.riichi ? 'riichi' : 'none';
}

/** Disabled state and reason per situation toggle. */
export function situationOptionStates(
  input: HandInput,
): Record<SituationOption, SituationOptionState> {
  const isDealer = input.seatWind === 'east';
  const tenhou = input.tenhou || input.chiihou;
  return {
    chankan: {
      disabled: input.rinshan || input.haitei || tenhou,
      hint: input.rinshan ? 'chankan-rinshan' : undefined,
    },
    chiihou: {
      disabled: isDealer,
      hint: isDealer ? 'chiihou-dealer' : undefined,
    },
    haitei: {
      disabled: input.houtei || input.chankan || input.rinshan || tenhou,
      hint: input.houtei ? 'haitei-houtei' : undefined,
    },
    houtei: {
      disabled: input.haitei || input.rinshan || tenhou,
      hint: input.haitei ? 'haitei-houtei' : undefined,
    },
    ippatsu: {
      disabled: tenhou || !input.riichi,
      hint: tenhou ? 'ippatsu-tenhou' : undefined,
    },
    riichi: {
      disabled: tenhou,
      hint: tenhou ? 'riichi-tenhou' : undefined,
    },
    rinshan: {
      disabled: input.chankan || input.houtei || tenhou,
      hint: input.chankan ? 'chankan-rinshan' : undefined,
    },
    tenhou: {
      disabled: !isDealer,
      hint: isDealer ? undefined : 'tenhou-dealer',
    },
  };
}

/** Drops everything that may be illegal under `rule`, keeping situation flags. */
export function switchRule(input: HandState, rule: RuleKind): HandState {
  const seats = seatsFor(rule);
  return reconcile({
    ...clearHandInput(input),
    kita: rule === 'sanma' ? Math.min(input.kita, MAX_KITA) : 0,
    roundWind: seats.includes(input.roundWind) ? input.roundWind : 'east',
    rule,
    seatWind: seats.includes(input.seatWind) ? input.seatWind : 'east',
    winningTileSet: false,
  });
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
