import {
  For,
  Show,
  createEffect,
  onCleanup,
  onMount,
  type JSX,
} from 'solid-js';

import Button from '../../../components/ui/Button';
import type { HandInput, MeldKind } from '../../../core/types';
import { meldLabel } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { type MeldHint, canAddMeld, meldFromTiles } from './melds';
import { canToggleRedSelection } from './red-fives';

export interface HandSelectionBarProps {
  /** The relative wrapper the bar positions itself under. */
  anchor: () => HTMLElement | undefined;
  disabled?: boolean;
  /** Clears the pick once an action ran or the pick was cancelled. */
  onClearSelection: () => void;
  onMakeMeld: (kind: MeldKind, indexes: readonly number[]) => void;
  onMarkWinning: (index: number) => void;
  onRemoveSelection: (indexes: readonly number[]) => void;
  onToggleRed: (indexes: readonly number[]) => void;
  selection: readonly number[];
  value: HandInput;
}

/**
 * Floating actions for the current tile pick: mark the winning tile, build a
 * meld, flip red fives or drop the picked tiles. The bar hugs the picked range
 * and repeats the meld limits as hints.
 */
function HandSelectionBar(props: HandSelectionBarProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  let bar: HTMLDivElement | undefined;

  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const hintText = (hint: MeldHint): string =>
    ({
      limit: t().handMeldHintLimit,
      'sanma-no-chi': t().handMeldHintSanmaNoChi,
    })[hint];
  const meldHints = (): string[] => {
    const hints = meldKindsFor(props.selection.length).flatMap(
      kind => canAddMeld(props.value, kind).hint ?? [],
    );
    return [...new Set(hints)].map(hint => hintText(hint));
  };
  const canMeld = (kind: MeldKind): boolean =>
    meldFromTiles(props.value, kind, props.selection) !== undefined;

  /** Places the floating actions under the picked range. */
  const positionBar = (): void => {
    const picked = new Set(props.selection);
    const element = bar;
    const wrap = props.anchor();
    if (!element || !wrap || props.value.closedTiles.length === 0) {
      return;
    }
    const nodes = [
      ...wrap.querySelectorAll<HTMLElement>('[data-tray-index]'),
    ].filter(node => picked.has(Number(node.dataset.trayIndex)));
    if (nodes.length === 0) {
      return;
    }
    const wrapRect = wrap.getBoundingClientRect();
    const rects = nodes.map(node => node.getBoundingClientRect());
    const left = Math.min(...rects.map(rect => rect.left));
    const right = Math.max(...rects.map(rect => rect.right));
    const tray = wrap.querySelector('.calc-tray');
    const trayBottom =
      tray === null ? wrapRect.bottom : tray.getBoundingClientRect().bottom;
    const width = element.offsetWidth;
    const x = Math.min(
      Math.max((left + right - width) / 2 - wrapRect.left, 0),
      Math.max(0, wrap.clientWidth - width),
    );
    element.style.left = `${String(x)}px`;
    element.style.top = `${String(trayBottom - wrapRect.top + 6)}px`;
  };

  createEffect(positionBar);

  onMount(() => {
    window.addEventListener('resize', positionBar);
  });
  onCleanup(() => {
    window.removeEventListener('resize', positionBar);
  });

  return (
    <Show when={props.selection.length > 0}>
      <div
        aria-label={t().handSelection(props.selection.length)}
        class="calc-selection"
        ref={node => {
          bar = node;
        }}
        role="group"
      >
        <span class="text-xs font-bold text-[var(--accent)]">
          {t().handSelection(props.selection.length)}
        </span>
        <Show when={props.selection.length === 1}>
          <Button
            disabled={props.disabled}
            onClick={() => {
              const index = props.selection[0];
              if (index !== undefined) {
                props.onClearSelection();
                props.onMarkWinning(index);
              }
            }}
            size="sm"
            variant="ghost"
          >
            {t().handActionsMarkWinning}
          </Button>
        </Show>
        <For each={meldKindsFor(props.selection.length)}>
          {kind => (
            <Button
              disabled={(props.disabled ?? false) || !canMeld(kind)}
              onClick={() => {
                const indexes = props.selection;
                props.onClearSelection();
                props.onMakeMeld(kind, indexes);
              }}
              size="sm"
              variant="ghost"
            >
              {meldLabel(kind, locale())}
            </Button>
          )}
        </For>
        <Show when={canToggleRedSelection(props.value, props.selection)}>
          <Button
            onClick={() => {
              const indexes = props.selection;
              props.onClearSelection();
              props.onToggleRed(indexes);
            }}
            size="sm"
            variant="ghost"
          >
            {t().handActionsRed}
          </Button>
        </Show>
        <Button
          disabled={props.disabled}
          onClick={() => {
            const indexes = props.selection;
            props.onClearSelection();
            props.onRemoveSelection(indexes);
          }}
          size="sm"
          variant="danger"
        >
          {t().handActionsRemove}
        </Button>
        <Button
          onClick={() => {
            props.onClearSelection();
          }}
          size="sm"
          variant="ghost"
        >
          {t().cancel}
        </Button>
        <Show when={meldHints().length > 0}>
          <span class="text-[11px] text-[var(--text-muted)]">
            {meldHints().join('；')}
          </span>
        </Show>
      </div>
    </Show>
  );
}

/** Melds a selection of this size can become. */
function meldKindsFor(count: number): readonly MeldKind[] {
  if (count === 3) {
    return ['chi', 'pon'];
  }
  return count === 4 ? ['daiminkan', 'shouminkan', 'ankan'] : [];
}

export default HandSelectionBar;
