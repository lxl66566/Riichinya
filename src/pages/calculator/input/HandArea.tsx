import { For, Show, type JSX } from 'solid-js';

import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import { cx } from '../../../components/ui/cx';
import { tileFace } from '../../../components/ui/Tile';
import type { HandInput, Tile as TileValue } from '../../../core/types';
import {
  canToggleRedFive,
  concealedCapacity,
  isRedFive,
  isWinningTileSet,
  type TileRef,
} from './hand';
import { TileView } from './TileView';

export interface HandAreaProps {
  /** Concealed tile index whose action row is open; -1 closes it. */
  actionIndex: number;
  disabled?: boolean;
  onCloseActions: () => void;
  onMarkWinning: (index: number) => void;
  onOpenActions: (index: number) => void;
  onRemove: (ref: TileRef) => void;
  onToggleRed: (ref: TileRef) => void;
  onToggleWinningPick: () => void;
  value: HandInput;
  winningPick: boolean;
}

interface HandTileProps {
  disabled?: boolean;
  marked?: boolean;
  onLongPress: () => void;
  onTap: () => void;
  /** Renders the corner 赤/普 chip when the tile can flip. */
  onToggleRed?: () => void;
  tile: TileValue;
}

/** Concealed tiles, the winning slot and the per-tile action row. */
function HandArea(props: HandAreaProps): JSX.Element {
  const winningSet = (): boolean => isWinningTileSet(props.value);
  const slots = (): number =>
    Math.max(
      0,
      concealedCapacity(props.value) -
        props.value.closedTiles.length -
        (winningSet() ? 1 : 0),
    );
  const actionTile = (): TileValue | undefined =>
    props.value.closedTiles[props.actionIndex];

  return (
    <div class="flex flex-col gap-2">
      <div
        aria-label="手牌"
        class="flex flex-wrap items-center gap-x-0.5 gap-y-1"
        role="group"
      >
        <For each={props.value.closedTiles}>
          {(tile, index) => (
            <HandTile
              disabled={props.disabled}
              onLongPress={() => {
                props.onOpenActions(index());
              }}
              onTap={() => {
                if (props.winningPick) {
                  props.onMarkWinning(index());
                } else {
                  props.onRemove({ index: index(), kind: 'closed' });
                }
              }}
              onToggleRed={
                canToggleRedFive(props.value, {
                  index: index(),
                  kind: 'closed',
                })
                  ? () => {
                      props.onToggleRed({ index: index(), kind: 'closed' });
                    }
                  : undefined
              }
              tile={tile}
            />
          )}
        </For>
        <For each={Array.from({ length: slots() })}>
          {() => <PlaceholderTile />}
        </For>
        <Show when={winningSet()}>
          <HandTile
            disabled={props.disabled}
            marked
            onLongPress={() => {
              props.onOpenActions(-1);
            }}
            onTap={() => {
              props.onRemove({ kind: 'winning' });
            }}
            onToggleRed={
              canToggleRedFive(props.value, { kind: 'winning' })
                ? () => {
                    props.onToggleRed({ kind: 'winning' });
                  }
                : undefined
            }
            tile={props.value.winningTile}
          />
        </Show>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <span class="text-xs font-semibold text-[var(--text-muted)]">
          和了牌
        </span>
        <Show
          fallback={
            <span class="inline-flex min-h-11 items-center rounded-[var(--radius-sm)] border border-dashed border-[var(--border-strong)] px-2 text-xs text-[var(--text-muted)]">
              未指定
            </span>
          }
          when={winningSet()}
        >
          <span class="inline-flex items-center gap-1">
            <TileView size="sm" tile={props.value.winningTile} />
            <Badge tone="accent">和了</Badge>
          </span>
        </Show>
        <span data-win-pick="">
          <Button
            disabled={props.disabled}
            onClick={() => {
              props.onToggleWinningPick();
            }}
            size="sm"
            variant="ghost"
          >
            {props.winningPick ? '取消指定' : '更改'}
          </Button>
        </span>
      </div>

      <Show when={props.winningPick}>
        <p class="m-0 text-xs text-[var(--accent)]" role="status">
          点选手牌中的一张作为和了牌
        </p>
      </Show>

      <Show when={props.actionIndex >= 0 && actionTile() !== undefined}>
        <div class="flex flex-wrap items-center gap-1 rounded-[var(--radius-md)] bg-[var(--surface-sunken)] p-2">
          <span class="text-xs text-[var(--text-muted)]">
            第 {props.actionIndex + 1} 张
          </span>
          <Button
            disabled={props.disabled}
            onClick={() => {
              props.onMarkWinning(props.actionIndex);
            }}
            size="sm"
            variant="ghost"
          >
            设为和了牌
          </Button>
          <Button
            disabled={
              (props.disabled ?? false) ||
              !canToggleRedFive(props.value, {
                index: props.actionIndex,
                kind: 'closed',
              })
            }
            onClick={() => {
              props.onToggleRed({
                index: props.actionIndex,
                kind: 'closed',
              });
            }}
            size="sm"
            variant="ghost"
          >
            赤5 切换
          </Button>
          <Button
            disabled={props.disabled}
            onClick={() => {
              props.onRemove({ index: props.actionIndex, kind: 'closed' });
            }}
            size="sm"
            variant="danger"
          >
            删除
          </Button>
          <Button
            onClick={() => {
              props.onCloseActions();
            }}
            size="sm"
            variant="ghost"
          >
            关闭
          </Button>
        </div>
      </Show>
    </div>
  );
}

/** Tap removes, long-press or context menu opens the per-tile action row. */
function HandTile(props: HandTileProps): JSX.Element {
  let longPressed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = (): void => {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  };
  const reading = (): string => tileFace(props.tile).reading;
  return (
    <div class="calc-hand-slot">
      <button
        aria-label={`${props.marked === true ? '和了牌 ' : ''}${reading()}`}
        class={cx(
          'shrink-0 rounded-[var(--radius-sm)] border-0 bg-transparent p-0',
          props.marked === true &&
            'outline-2 outline-[var(--accent)] outline-offset-1',
        )}
        data-hand-tile=""
        disabled={props.disabled}
        onClick={() => {
          stop();
          if (longPressed) {
            longPressed = false;
            return;
          }
          props.onTap();
        }}
        onContextMenu={event => {
          event.preventDefault();
          stop();
          props.onLongPress();
        }}
        onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault();
            props.onLongPress();
          }
        }}
        onPointerCancel={stop}
        onPointerDown={() => {
          longPressed = false;
          stop();
          timer = setTimeout(() => {
            longPressed = true;
            props.onLongPress();
          }, 400);
        }}
        onPointerLeave={stop}
        onPointerUp={stop}
        type="button"
      >
        <TileView size="sm" tile={props.tile} />
      </button>
      <Show when={props.onToggleRed}>
        {onToggleRed => (
          <button
            aria-label={`${reading()} ${isRedFive(props.tile) ? '取消赤5' : '设为赤5'}`}
            class={cx(
              'calc-red-chip calc-target',
              isRedFive(props.tile)
                ? 'text-[var(--danger)]'
                : 'text-[var(--text-muted)]',
            )}
            data-red-chip=""
            disabled={props.disabled}
            onClick={() => {
              onToggleRed()();
            }}
            type="button"
          >
            {isRedFive(props.tile) ? '普' : '赤'}
          </button>
        )}
      </Show>
    </div>
  );
}

function PlaceholderTile(): JSX.Element {
  return (
    <span
      aria-hidden="true"
      class="h-[var(--tile-h-sm)] w-[var(--tile-w-sm)] shrink-0 rounded-[var(--radius-sm)] border border-dashed border-[var(--border-strong)] opacity-70"
    />
  );
}

export default HandArea;
