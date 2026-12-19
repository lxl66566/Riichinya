import { createMemo, createSignal, Show, type JSX } from 'solid-js';

import Button from '../../../components/ui/Button';
import { cx } from '../../../components/ui/cx';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import type { HandInput, RuleKind } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import DoraSection from './DoraSection';
import {
  appendTiles,
  appendTilesTracked,
  markWinningTile,
  removeClosedTiles,
  removeLastTile,
} from './hand-mutations';
import {
  asHandState,
  clearHandInput,
  isInputEmpty,
  remainingTiles,
  type HandState,
} from './hand-state';
import HandArea from './HandArea';
import { makeMeld, removeMeld, setMeldFrom } from './melds';
import { toggleRedSelection } from './red-fives';
import RuleSwitchConfirm from './RuleSwitchConfirm';
import ShortcutHelp from './ShortcutHelp';
import {
  applySituationPatch,
  reconcile,
  switchRule,
  type SituationPatch,
} from './situation';
import SituationPanel from './SituationPanel';
import { flyAppendedTiles } from './tile-flight';
import TilePalette, { type PalettePick } from './TilePalette';
import { useHandShortcuts } from './useHandShortcuts';
import { validateHandInput, type HandIssue } from './validate';

export interface HandInputPanelProps {
  canRedo: boolean;
  canUndo: boolean;
  disabled?: boolean;
  onChange: (next: HandInput) => void;
  onRedo: () => void;
  onUndo: () => void;
  value: HandInput;
}

const CARD =
  'flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-3';

/**
 * Hand input surface: palette, tile tray, melds, dora and situation. All
 * mutations go through the pure helpers of the input modules.
 */
function HandInputPanel(props: HandInputPanelProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const [confirmRule, setConfirmRule] = createSignal<null | RuleKind>(null);

  const locale = () => settings.value().locale;
  const state = (): HandState => asHandState(props.value);
  const update = (mutate: (input: HandState) => HandState): void => {
    const current = state();
    const mutated = mutate(current);
    if (mutated === current) {
      return;
    }
    props.onChange(reconcile(mutated));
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
  /** Single-line status under the tray; the result rail lists the rest. */
  const status = createMemo(() => {
    const problems = visibleIssues();
    if (problems.length === 0) {
      return undefined;
    }
    return {
      error: problems.some(issue => issue.level === 'error'),
      message: problems.map(issue => issue.message).join('；'),
    };
  });
  const shortcuts = useHandShortcuts({
    disabled: () => props.disabled === true,
    onAppend: tiles => {
      update(input => appendTiles(input, tiles));
    },
    onClear: () => {
      update(clearHandInput);
    },
    onRedo: () => {
      props.onRedo();
    },
    onRemoveLast: () => {
      update(removeLastTile);
    },
    onUndo: () => {
      props.onUndo();
    },
  });

  const applyRule = (rule: RuleKind): void => {
    // The persisted draft is restored against the settings rule, so both move
    // together when the calculator switches rules.
    settings.setRule(rule);
    update(input => switchRule(input, rule));
  };

  const selectRule = (rule: RuleKind): void => {
    if (props.disabled === true || rule === props.value.rule) {
      return;
    }
    if (isInputEmpty(props.value)) {
      applyRule(rule);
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
    applyRule(rule);
  };

  const patchSituation = (patch: SituationPatch): void => {
    update(input => applySituationPatch(input, patch));
  };

  /** Adds one palette gesture as one transaction and flies each landed face. */
  const pickTiles = (picks: readonly PalettePick[]): void => {
    const before = state();
    const { landings, next } = appendTilesTracked(
      before,
      picks.map(pick => pick.tile),
    );
    if (next === before) {
      return;
    }
    props.onChange(reconcile(next));
    const origins = [...picks];
    const flights = landings.flatMap(landing => {
      const match = origins.findIndex(pick => pick.tile === landing.tile);
      if (match < 0) {
        return [];
      }
      const [pick] = origins.splice(match, 1);
      return pick === undefined
        ? []
        : [{ origin: pick.origin, slot: landing.slot }];
    });
    flyAppendedTiles(flights);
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
          class="ui-button--desktop-only ml-auto"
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
          <RuleSwitchConfirm
            onCancel={() => {
              setConfirmRule(null);
            }}
            onConfirm={confirmRuleSwitch}
            rule={rule()}
          />
        )}
      </Show>

      <div class="grid gap-3 lg:grid-cols-2 lg:items-start">
        <section
          class={cx(
            CARD,
            'lg:col-span-2',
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
              disabled={props.disabled === true || !props.canUndo}
              onClick={() => {
                props.onUndo();
              }}
              size="sm"
              variant="ghost"
            >
              {t().undoAction}
            </Button>
            <Button
              disabled={props.disabled === true || !props.canRedo}
              onClick={() => {
                props.onRedo();
              }}
              size="sm"
              variant="ghost"
            >
              {t().redoAction}
            </Button>
            <Button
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
            status={status()}
            value={props.value}
          />
        </section>

        <div class="lg:col-span-2">
          <TilePalette
            buffer={shortcuts.buffer()}
            disabled={props.disabled}
            onPick={pickTiles}
            rule={props.value.rule}
          />
        </div>

        <div class="lg:col-start-1 lg:row-start-3">
          <SituationPanel
            disabled={props.disabled}
            onPatch={patchSituation}
            value={props.value}
          />
        </div>

        <div class="lg:col-start-2 lg:row-start-3">
          <DoraSection
            disabled={props.disabled}
            onUpdate={update}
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
