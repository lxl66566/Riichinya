/**
 * Rows of the standings board. Uma and the projection only exist for a full
 * table, so an incomplete table reports `full: false` and leaves both `undefined`
 * instead of paying the last rank zero.
 */
import {
  computeStandings,
  type RankedTotal,
  rankPlayers,
  type Session,
} from '../../store/sessions';

export interface BoardRow extends RankedTotal {
  /** Last seat of the table; rendered muted. */
  last: boolean;
  /** `relative + uma`; only set for a full table. */
  projected?: number;
  /** Points gained or lost against the return score. */
  relative: number;
  /** Uma in points; only set for a full table. */
  uma?: number;
}

export interface BoardRows {
  full: boolean;
  rows: BoardRow[];
}

export function boardRows(session: Session): BoardRows {
  const ranked = rankPlayers(session);
  const standings = computeStandings(session, ranked);
  const byPlayer = new Map(
    standings.ok
      ? standings.standings.map(row => [row.playerId, row] as const)
      : [],
  );
  const last = ranked.length - 1;
  const rows = ranked.map((row, index) => {
    const standing = byPlayer.get(row.playerId);
    return {
      ...row,
      last: index === last,
      projected: standing?.final,
      relative: row.total - session.returnScore,
      uma: standing?.uma,
    };
  });
  return { full: standings.ok, rows };
}
