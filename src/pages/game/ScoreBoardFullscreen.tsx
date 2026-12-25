import {
  createMemo,
  createSignal,
  For,
  onCleanup,
  onMount,
  Show,
  type JSX,
} from 'solid-js';

import Button from '../../components/ui/Button';
import {
  lockPageScroll,
  unlockPageScroll,
} from '../../components/ui/scroll-lock';
import { seatLabel, type SeatRelation } from '../../i18n/terms';
import { useLocale, useMessages } from '../../i18n/use-messages';
import { type Session, seatDirectionOf } from '../../store/sessions';
import { type BoardRow, boardRows } from './board';
import { deltaTone, formatPoints, potText, signedPoints } from './deltas';
import { roundLabelText } from './round-state';

export interface ScoreBoardFullscreenProps {
  onClose: () => void;
  onRiichi: (playerId: string) => void;
  session: Session;
}

/** Relation one seat reads a diff under, in reading order. */
type DiffRelation = Exclude<SeatRelation, 'self'>;

/** Screen sides, in counterclockwise turn order. */
type SeatPosition = 'bottom' | 'left' | 'right' | 'top';

const TURN_ORDER: readonly SeatPosition[] = ['bottom', 'right', 'top', 'left'];

// Static values feed the uno extractor, which scans JSX only, so this file
// needs an explicit include for the icon names below.
// @unocss-include
const RELATION_ARROW: Record<DiffRelation, string> = {
  kamicha: 'i-lucide-arrow-left',
  opposite: 'i-lucide-arrow-up',
  shimocha: 'i-lucide-arrow-right',
};

/** Entry order on a panel: kamicha, opposite, shimocha, left to right. */
const RELATION_ORDER: Record<DiffRelation, number> = {
  kamicha: 0,
  opposite: 1,
  shimocha: 2,
};

/**
 * Screen side per seat index in turn order: the next player sits to the right
 * (shimocha), so four seats run bottom/right/top/left; a three-seat table keeps
 * both opponents on the sides and a two-seat table puts them opposite.
 */
const POSITIONS_BY_PLAYERS: ReadonlyMap<number, readonly SeatPosition[]> =
  new Map([
    [2, ['bottom', 'top']],
    [3, ['bottom', 'right', 'left']],
    [4, ['bottom', 'right', 'top', 'left']],
  ]);

/** One diff entry of a seat: the other player and this seat's lead over them. */
interface SeatDiff {
  arrow: string;
  name: string;
  relation: DiffRelation;
  tone: ReturnType<typeof deltaTone>;
  value: number;
}

function positionForSeat(
  playerCount: number,
  seat: number,
  rotation: number,
): SeatPosition {
  const base = POSITIONS_BY_PLAYERS.get(playerCount)?.[seat] ?? 'bottom';
  return rotatePosition(base, rotation);
}

/**
 * How `otherSeat` reads from `seat`: the seat after it is the shimocha on its
 * right, the seat before it is the kamicha on its left, and a four-seat table
 * also has the opposite seat across.
 */
function relationBetween(
  playerCount: number,
  seat: number,
  otherSeat: number,
): DiffRelation {
  const offset = (otherSeat - seat + playerCount) % playerCount;
  if (playerCount === 2) {
    return 'opposite';
  }
  if (offset === 1) {
    return 'shimocha';
  }
  if (offset === playerCount - 1) {
    return 'kamicha';
  }
  return 'opposite';
}

/** Position after rotating the whole table by `rotation` quarter turns. */
function rotatePosition(
  position: SeatPosition,
  rotation: number,
): SeatPosition {
  const index = TURN_ORDER.indexOf(position);
  return TURN_ORDER[(index + rotation) % TURN_ORDER.length] ?? position;
}

/**
 * Fullscreen table for a shared screen: each player gets a panel facing their
 * side, always showing that seat's own lead over the other seats under an
 * arrow pointing at them. The centre button rotates the layout a quarter
 * turn, so the unoccupied 三麻 edge can sit where the physical table has no
 * player. A press on the backdrop closes the mode.
 */
function ScoreBoardFullscreen(props: ScoreBoardFullscreenProps): JSX.Element {
  const t = useMessages();
  const locale = useLocale();
  /** Quarter turns of the whole layout, counterclockwise. */
  const [rotation, setRotation] = createSignal(0);
  let dialog: HTMLDialogElement | undefined;
  let pressedOnBackdrop = false;
  /** Wake lock handle while the fullscreen table is open. */
  let wakeLock: undefined | WakeLockSentinel;

  const rows = createMemo(() => boardRows(props.session).rows);
  const isSanma = (): boolean => props.session.rule === 'sanma';

  const acquireWakeLock = (): void => {
    if (!('wakeLock' in navigator)) {
      return;
    }
    navigator.wakeLock
      .request('screen')
      .then(lock => {
        wakeLock = lock;
      })
      .catch(() => {});
  };
  // The browser drops the lock while hidden, so re-request it on return.
  const onVisibilityChange = (): void => {
    if (wakeLock !== undefined && document.visibilityState === 'visible') {
      acquireWakeLock();
    }
  };

  onMount(() => {
    lockPageScroll();
    dialog?.showModal();
    acquireWakeLock();
    document.addEventListener('visibilitychange', onVisibilityChange);
  });
  onCleanup(() => {
    unlockPageScroll();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    void wakeLock?.release().catch(() => {});
    wakeLock = undefined;
  });

  return (
    <dialog
      aria-label={t().fullscreenTitle}
      class="game-fs-dialog"
      onCancel={event => {
        event.preventDefault();
        props.onClose();
      }}
      onPointerDown={event => {
        pressedOnBackdrop = event.target === event.currentTarget;
      }}
      onPointerUp={event => {
        if (pressedOnBackdrop && event.target === event.currentTarget) {
          props.onClose();
        }
        pressedOnBackdrop = false;
      }}
      ref={node => {
        dialog = node;
      }}
    >
      <div class="game-fs-grid">
        <For each={rows()}>
          {row => {
            const position = (): SeatPosition =>
              positionForSeat(
                props.session.players.length,
                row.seat,
                rotation(),
              );
            const diffs = (): SeatDiff[] =>
              seatDiffs(props.session.players.length, row, rows());
            return (
              <div class={`game-fs-zone game-fs-zone--${position()}`}>
                <div class="game-fs-rotator">
                  <section
                    aria-label={row.playerName}
                    class="game-fs-card game-fs-panel"
                    role="group"
                  >
                    <div class="game-fs-body">
                      <span class="game-fs-head">
                        <span class="game-fs-wind">
                          {seatLabel(
                            seatDirectionOf(props.session, row.seat),
                            locale(),
                          )}
                        </span>
                        <span class="game-fs-name">{row.playerName}</span>
                        <Show
                          when={row.playerId === props.session.dealerPlayerId}
                        >
                          <span class="game-fs-badge">{t().dealerShort}</span>
                        </Show>
                        <span class="game-fs-rank">
                          {t().rankLabel(row.rank)}
                        </span>
                      </span>
                      <span class="game-fs-score">
                        {formatPoints(row.total)}
                      </span>
                      <span class="game-fs-diffs">
                        <For each={diffs()}>
                          {diff => (
                            <span class="game-fs-diff-entry">
                              <span
                                aria-hidden="true"
                                class={`${diff.arrow} game-fs-diff-arrow h-3 w-3`}
                              />
                              <span class="game-fs-diff-name">{diff.name}</span>{' '}
                              <span
                                class={`game-fs-diff-value game-fs-diff-value--${diff.tone}`}
                              >
                                {signedPoints(diff.value)}
                              </span>
                            </span>
                          )}
                        </For>
                      </span>
                    </div>
                    <Button
                      onClick={() => {
                        props.onRiichi(row.playerId);
                      }}
                      size="sm"
                      variant="ghost"
                    >
                      {t().riichi}
                    </Button>
                  </section>
                </div>
              </div>
            );
          }}
        </For>
        <Show when={isSanma()}>
          <div
            class={`game-fs-zone game-fs-zone--${rotatePosition('top', rotation())}`}
          >
            <div class="game-fs-rotator">
              <div class="game-fs-card game-fs-empty">
                {seatLabel('north', locale())}
              </div>
            </div>
          </div>
        </Show>
        <div class="game-fs-center">
          <p class="game-fs-round m-0">
            {roundLabelText(props.session)} · {String(props.session.honba)}
            {t().honba}
          </p>
          <p class="m-0">
            {t().riichiSticks} {potText(props.session)}
          </p>
          <Button
            ariaLabel={t().fullscreenRotate}
            class="game-fs-rotate"
            onClick={() => {
              setRotation(current => (current + 1) % TURN_ORDER.length);
            }}
            size="sm"
            variant="ghost"
          >
            <span aria-hidden="true" class="i-lucide-rotate-cw h-4 w-4" />
          </Button>
          <p class="game-fs-hint m-0">{t().fullscreenExitHint}</p>
        </div>
      </div>
    </dialog>
  );
}

function seatDiffs(
  count: number,
  row: BoardRow,
  others: readonly BoardRow[],
): SeatDiff[] {
  return others
    .filter(other => other.playerId !== row.playerId)
    .map(other => {
      const relation = relationBetween(count, row.seat, other.seat);
      const value = row.total - other.total;
      return {
        arrow: RELATION_ARROW[relation],
        name: other.playerName,
        relation,
        tone: deltaTone(value),
        value,
      };
    })
    .toSorted(
      (a, b) => RELATION_ORDER[a.relation] - RELATION_ORDER[b.relation],
    );
}

export default ScoreBoardFullscreen;
