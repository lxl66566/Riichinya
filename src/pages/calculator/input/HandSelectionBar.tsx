import { For, Show, type JSX } from 'solid-js';

import Button from '../../../components/ui/Button';
import type { HandInput, MeldKind } from '../../../core/types';
import { meldLabel } from '../../../i18n/terms';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { type MeldHint, canAddMeld, meldFromTiles } from './melds';
import { canToggleRedSelection } from './red-fives';

export interface HandSelectionBarProps {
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
 * Actions for the current tile pick: mark the winning tile, build a meld,
 * flip red fives or drop the picked tiles. The bar sits in the tray column so
 * it never covers the status row or the palette, and every disabled meld
 * button states its reason beside the buttons.
 */
function HandSelectionBar(props: HandSelectionBarProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();

  const locale = (): 'ja' | 'zh' => settings.value().locale;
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
    return meldFromTiles(props.value, kind, props.selection) === undefined
      ? 'shape'
      : undefined;
  };
  const canMeld = (kind: MeldKind): boolean => blockOf(kind) === undefined;
  const meldHints = (): string[] => {
    const hints = meldKindsFor(props.selection.length).flatMap(kind => {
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
        <Show when={props.selection.length === 1}>
          <Button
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
              disabled={!canMeld(kind)}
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
