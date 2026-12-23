import { For, Show, type JSX } from 'solid-js';

import Button from '../../../components/ui/Button';
import type { HandInput, MeldKind } from '../../../core/types';
import { meldLabel } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import type { TileRef } from './hand-state';
import { type MeldHint, canAddMeld, meldFromTiles } from './melds';
import { canToggleRedSelection } from './red-fives';

export interface HandSelectionBarProps {
  /** Clears the pick once an action ran or the pick was cancelled. */
  onClearSelection: () => void;
  onMakeMeld: (kind: MeldKind, indexes: readonly number[]) => void;
  onMarkWinning: (index: number) => void;
  onRemoveSelection: (refs: readonly TileRef[]) => void;
  onToggleRed: (refs: readonly TileRef[]) => void;
  selection: readonly TileRef[];
  value: HandInput;
}

/**
 * Actions for the current tile pick: mark the winning tile, build a meld,
 * flip red fives or drop the picked tiles. The bar sits in the tray column so
 * it never covers the status row or the palette, and every disabled meld
 * button states its reason beside the buttons.
 */
function HandSelectionBar(props: HandSelectionBarProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();

  const locale = (): 'ja' | 'zh' => settings.value().locale;
  const closedOnly = (): boolean =>
    props.selection.every(ref => ref.kind === 'closed');
  const closedIndexes = (): readonly number[] =>
    props.selection.flatMap(ref => (ref.kind === 'closed' ? [ref.index] : []));
  const singleClosedIndex = (): number | undefined => {
    const [ref] = props.selection;
    return props.selection.length === 1 && ref?.kind === 'closed'
      ? ref.index
      : undefined;
  };
  const meldKinds = (): readonly MeldKind[] =>
    closedOnly() ? meldKindsFor(props.selection.length) : [];
  const hintText = (hint: MeldHint, kind: MeldKind): string =>
    ({
      limit: t().handMeldHintLimit,
      'sanma-no-chi': t().handMeldHintSanmaNoChi,
      shape: t().handMeldHintShape(meldLabel(kind, locale())),
    })[hint];
  const blockOf = (kind: MeldKind): MeldHint | undefined => {
    const state = canAddMeld(props.value, kind);
    if (state.disabled) {
      return state.hint;
    }
    return meldFromTiles(props.value, kind, closedIndexes()) === undefined
      ? 'shape'
      : undefined;
  };
  const canMeld = (kind: MeldKind): boolean => blockOf(kind) === undefined;
  const meldHints = (): string[] => {
    const hints = meldKinds().flatMap(kind => {
      const hint = blockOf(kind);
      return hint === undefined ? [] : [hintText(hint, kind)];
    });
    return [...new Set(hints)];
  };

  return (
    <Show when={props.selection.length > 0}>
      <div
        aria-label={t().handSelection(props.selection.length)}
        class="flex w-max max-w-[min(560px,100%)] flex-wrap items-center gap-1 rounded-[var(--radius-md)] border border-[var(--accent)] bg-[var(--surface-raised)] p-2 shadow-[var(--shadow-md)]"
        role="group"
      >
        <span class="text-xs font-bold text-[var(--accent)]">
          {t().handSelection(props.selection.length)}
        </span>
        <Show when={singleClosedIndex() !== undefined}>
          <Button
            onClick={() => {
              const index = singleClosedIndex();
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
        <For each={meldKinds()}>
          {kind => (
            <Button
              disabled={!canMeld(kind)}
              onClick={() => {
                const indexes = closedIndexes();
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
              const refs = props.selection;
              props.onClearSelection();
              props.onToggleRed(refs);
            }}
            size="sm"
            variant="ghost"
          >
            {t().handActionsRed}
          </Button>
        </Show>
        <Button
          onClick={() => {
            const refs = props.selection;
            props.onClearSelection();
            props.onRemoveSelection(refs);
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
