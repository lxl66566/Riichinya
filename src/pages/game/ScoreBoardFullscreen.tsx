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
import { seatLabel } from '../../i18n/terms';
import { useLocale, useMessages } from '../../i18n/use-messages';
import { type Session, seatDirectionOf } from '../../store/sessions';
import { type BoardRow, boardRows } from './board';
import { deltaTone, formatPoints, potText, signedPoints } from './deltas';
import {
  type DiffRelation,
  emptySeatPosition,
  nextEmptySlot,
  RELATION_ARROW,
  RELATION_ORDER,
  relationBetween,
  seatPosition,
  type SeatPosition,
  TURN_ORDER,
} from './fullscreen-layout';
import { roundLabelText } from './round-state';

export interface ScoreBoardFullscreenProps {
  onClose: () => void;
  onRiichi: (playerId: string) => void;
  session: Session;
}

/** One diff entry of a seat: the other player and this seat's lead over them. */
interface SeatDiff {
  arrow: string;
  name: string;
  relation: DiffRelation;
  tone: ReturnType<typeof deltaTone>;
  value: number;
}

/**
 * Fullscreen table for a shared screen: each player gets a panel facing their
 * side, always showing that seat's own lead over the other seats under an
 * arrow pointing at them. The centre button rotates the layout a quarter
 * turn; on a 三麻 table the dashed empty seat is a button that walks the
 * unoccupied edge one step along the turn order per press, so the gap can sit
 * between any pair of seats. A press on the backdrop closes the mode.
 */
function ScoreBoardFullscreen(props: ScoreBoardFullscreenProps): JSX.Element {
  const t = useMessages();
  const locale = useLocale();
  /** Quarter turns of the whole layout, counterclockwise. */
  const [rotation, setRotation] = createSignal(0);
  /** Cycle slot of the 三麻 empty seat; the default keeps it opposite the dealer. */
  const [emptySlot, setEmptySlot] = createSignal(2);
  let dialog: HTMLDialogElement | undefined;
  let pressedOnBackdrop = false;
  /** Wake lock handle while the fullscreen table is open. */
  let wakeLock: undefined | WakeLockSentinel;

  const rows = createMemo(() => boardRows(props.session).rows);
  const playerCount = (): number => props.session.players.length;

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
              seatPosition(playerCount(), row.seat, rotation(), emptySlot());
            const diffs = (): SeatDiff[] =>
              seatDiffs(playerCount(), row, rows());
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
        <Show when={emptySeatPosition(playerCount(), rotation(), emptySlot())}>
          {position => (
            <div class={`game-fs-zone game-fs-zone--${position()}`}>
              <div class="game-fs-rotator">
                <button
                  aria-label={t().fullscreenEmptyMove}
                  class="game-fs-card game-fs-empty"
                  onClick={() => {
                    setEmptySlot(current => nextEmptySlot(current));
                  }}
                  title={t().fullscreenEmptyMove}
                  type="button"
                >
                  <span aria-hidden="true" class="i-lucide-move h-3.5 w-3.5" />
                  {seatLabel('north', locale())}
                </button>
              </div>
            </div>
          )}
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
