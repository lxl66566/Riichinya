import { createMemo, createSignal, For, Show, type JSX } from 'solid-js';

import Button from '../../../components/ui/Button';
import { cx } from '../../../components/ui/cx';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import type { HandInput, RuleKind, Tile } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import DoraPanel from './DoraPanel';
import {
  appendTile,
  appendTiles,
  asHandState,
  canSetIndicator,
  clearHandInput,
  isInputEmpty,
  makeMeld,
  markWinningTile,
  remainingTiles,
  removeClosedTiles,
  removeIndicator,
  removeLastTile,
  removeMeld,
  setIndicator,
  setMeldFrom,
  switchRule,
  toggleRedSelection,
  applySituationPatch,
  type HandState,
  type IndicatorSlot,
  type SituationPatch,
  type Suit,
} from './hand';
import HandArea from './HandArea';
import ShortcutHelp from './ShortcutHelp';
import SituationPanel from './SituationPanel';
import TilePalette from './TilePalette';
import { useHandShortcuts } from './useHandShortcuts';
import { validateHandInput, type HandIssue } from './validate';

export interface HandInputPanelProps {
  disabled?: boolean;
  onChange: (next: HandInput) => void;
  value: HandInput;
}

interface PickRequest {
  index: number;
  slot: IndicatorSlot;
  type: 'dora';
}

const CARD =
  'flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-3';

/**
 * Hand input surface: palette, tile tray, melds, dora and situation. All
 * mutations go through the pure helpers in `hand.ts`.
 */
function HandInputPanel(props: HandInputPanelProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const [confirmRule, setConfirmRule] = createSignal<null | RuleKind>(null);
  const [pick, setPick] = createSignal<null | PickRequest>(null);
  const [redFive, setRedFive] = createSignal<Record<Suit, boolean>>({
    m: false,
    p: false,
    s: false,
  });

  const locale = () => settings.value().locale;
  const state = (): HandState => asHandState(props.value);
  const update = (mutate: (input: HandState) => HandState): void => {
    props.onChange(mutate(state()));
  };
  const issues = createMemo(() => validateHandInput(props.value, locale()));
  const visibleIssues = createMemo(() =>
    isInputEmpty(props.value)
      ? issues().filter((issue: HandIssue) => issue.level === 'warning')
      : issues(),
  );
  const errors = createMemo(() =>
    visibleIssues().filter((issue: HandIssue) => issue.level === 'error'),
  );
  const shortcuts = useHandShortcuts({
    disabled: () => props.disabled === true,
    onAppend: tiles => {
      update(input => appendTiles(input, tiles));
    },
    onClear: () => {
      update(clearHandInput);
    },
    onRemoveLast: () => {
      update(removeLastTile);
    },
    redFive,
  });

  const resetModes = (): void => {
    setPick(null);
  };

  const selectRule = (rule: RuleKind): void => {
    if (props.disabled === true || rule === props.value.rule) {
      return;
    }
    if (isInputEmpty(props.value)) {
      resetModes();
      setRedFive({ m: false, p: false, s: false });
      update(input => switchRule(input, rule));
      return;
    }
    setConfirmRule(rule);
  };

  const confirmRuleSwitch = (): void => {
    const rule = confirmRule();
    setConfirmRule(null);
    if (rule === null) {
      return;
    }
    resetModes();
    setRedFive({ m: false, p: false, s: false });
    update(input => switchRule(input, rule));
  };

  const pickable = (tile: Tile): boolean => {
    const request = pick();
    return request === null
      ? true
      : canSetIndicator(state(), request.slot, request.index, tile);
  };

  const pickLabel = (): string | undefined => {
    const request = pick();
    return request === null
      ? undefined
      : t().palettePickLabel(t().doraRow(request.slot));
  };

  const handlePick = (tile: Tile): void => {
    const request = pick();
    if (request !== null) {
      update(input => setIndicator(input, request.slot, request.index, tile));
      setPick(null);
      return;
    }
    update(input => appendTile(input, tile));
  };

  const patchSituation = (patch: SituationPatch): void => {
    update(input => applySituationPatch(input, patch));
  };

  return (
    <section aria-label={t().handInputRegion} class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center gap-2">
        <SegmentedControl<RuleKind>
          label={t().rule}
          onChange={selectRule}
          options={[
            { label: t().ruleName('yonma'), value: 'yonma' },
            { label: t().ruleName('sanma'), value: 'sanma' },
          ]}
          value={props.value.rule}
        />
        <Button
          class="ml-auto"
          onClick={() => {
            shortcuts.openHelp();
          }}
          size="sm"
          variant="ghost"
        >
          {t().shortcutsButton}
        </Button>
      </div>

      <Show when={confirmRule()}>
        {rule => (
          <div
            aria-label={t().ruleSwitchConfirm}
            class="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-[var(--danger)] bg-[var(--danger-soft)] p-2"
            role="group"
          >
            <span class="text-xs text-[var(--danger)]">
              {t().ruleSwitchBody(t().ruleName(rule()))}
            </span>
            <div class="ml-auto flex gap-1">
              <Button onClick={confirmRuleSwitch} size="sm" variant="danger">
                {t().ruleSwitchConfirm}
              </Button>
              <Button
                onClick={() => {
                  setConfirmRule(null);
                }}
                size="sm"
                variant="ghost"
              >
                {t().ruleSwitchCancel}
              </Button>
            </div>
          </div>
        )}
      </Show>

      <div class="grid gap-3 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <section
          class={cx(
            CARD,
            'lg:col-start-1 lg:row-start-1',
            errors().length > 0 && 'border-[var(--danger)]',
          )}
        >
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="m-0 text-sm font-semibold">{t().hand}</h2>
            <span class="text-xs text-[var(--text-muted)]">
              {t().handRemaining(remainingTiles(props.value))}
            </span>
            <Button
              class="ml-auto"
              disabled={props.disabled}
              onClick={() => {
                update(clearHandInput);
              }}
              size="sm"
              variant="ghost"
            >
              {t().clear}
            </Button>
          </div>
          <HandArea
            disabled={props.disabled}
            onChangeMeldFrom={(index, from) => {
              update(input => setMeldFrom(input, index, from));
            }}
            onClearWinning={() => {
              update(input => ({ ...input, winningTileSet: false }));
            }}
            onMakeMeld={(kind, indexes) => {
              update(input => makeMeld(input, kind, indexes));
            }}
            onMarkWinning={index => {
              update(input => markWinningTile(input, index));
            }}
            onRemoveMeld={index => {
              update(input => removeMeld(input, index));
            }}
            onRemoveSelection={indexes => {
              update(input => removeClosedTiles(input, indexes));
            }}
            onToggleRed={indexes => {
              update(input => toggleRedSelection(input, indexes));
            }}
            value={props.value}
          />
          <Show when={visibleIssues().length > 0}>
            {/* The result rail owns the announced copy of these problems. */}
            <ul
              aria-label={t().inputIssues}
              class="m-0 flex list-none flex-col gap-0.5 p-0 text-xs"
            >
              <For each={visibleIssues().slice(0, 5)}>
                {issue => (
                  <li
                    class={
                      issue.level === 'error'
                        ? 'text-[var(--danger)]'
                        : 'text-[var(--text-muted)]'
                    }
                  >
                    {issue.message}
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </section>

        <div class="lg:col-start-2 lg:row-start-1">
          <TilePalette
            buffer={shortcuts.buffer()}
            disabled={props.disabled}
            onCancel={() => {
              setPick(null);
            }}
            onPick={handlePick}
            onToggleRedFive={suit => {
              setRedFive(previous => ({
                ...previous,
                [suit]: !previous[suit],
              }));
            }}
            pickable={pickable}
            pickLabel={pickLabel()}
            redFive={redFive()}
            rule={props.value.rule}
          />
        </div>

        <div class="lg:col-start-1 lg:row-start-2">
          <SituationPanel
            disabled={props.disabled}
            onPatch={patchSituation}
            value={props.value}
          />
        </div>

        <div class="lg:col-start-2 lg:row-start-2">
          <DoraPanel
            disabled={props.disabled}
            onClear={(slot: IndicatorSlot, index) => {
              update(input => removeIndicator(input, slot, index));
            }}
            onPick={(slot: IndicatorSlot, index) => {
              setPick({ index, slot, type: 'dora' });
            }}
            value={props.value}
          />
        </div>
      </div>

      <ShortcutHelp
        onClose={() => {
          shortcuts.closeHelp();
        }}
        open={shortcuts.helpOpen()}
      />
    </section>
  );
}

export default HandInputPanel;
