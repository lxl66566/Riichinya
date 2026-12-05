import { createMemo, createSignal, For, Show, type JSX } from 'solid-js';

import Button from '../../../components/ui/Button';
import { cx } from '../../../components/ui/cx';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import type { HandInput, MeldKind, RuleKind, Tile } from '../../../core/types';
import DoraPanel from './DoraPanel';
import {
  MELD_LABELS,
  appendTile,
  appendTiles,
  asHandState,
  buildMeld,
  canBuildMeld,
  canSetIndicator,
  clearHandInput,
  isInputEmpty,
  markWinningTile,
  remainingTiles,
  removeIndicator,
  removeLastTile,
  removeMeld,
  removeTile,
  replaceMeldTile,
  setIndicator,
  setMeldFrom,
  switchRule,
  toggleRedFive,
  addMeld,
  applySituationPatch,
  type HandState,
  type IndicatorSlot,
  type SituationPatch,
  type Suit,
} from './hand';
import HandArea from './HandArea';
import { MeldActions, MeldList } from './MeldEditor';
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

type PickRequest =
  | { index: number; slot: IndicatorSlot; type: 'dora' }
  | { index: number; type: 'meldTile' }
  | { kind: MeldKind; type: 'meld' };

const CARD =
  'flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-3';

/**
 * Hand input surface: palette, concealed hand, winning tile, melds, dora and
 * situation. All mutations go through the pure helpers in `hand.ts`.
 */
function HandInputPanel(props: HandInputPanelProps): JSX.Element {
  const [actionIndex, setActionIndex] = createSignal(-1);
  const [confirmRule, setConfirmRule] = createSignal<null | RuleKind>(null);
  const [pick, setPick] = createSignal<null | PickRequest>(null);
  const [redFive, setRedFive] = createSignal<Record<Suit, boolean>>({
    m: false,
    p: false,
    s: false,
  });
  const [winningPick, setWinningPick] = createSignal(false);

  const state = (): HandState => asHandState(props.value);
  const update = (mutate: (input: HandState) => HandState): void => {
    props.onChange(mutate(state()));
  };
  const issues = createMemo(() => validateHandInput(props.value));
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
    setWinningPick(false);
    setActionIndex(-1);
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
    if (request === null) {
      return true;
    }
    if (request.type === 'meld') {
      return canBuildMeld(state(), request.kind, tile);
    }
    if (request.type === 'meldTile') {
      const meld = state().melds[request.index];
      return (
        meld !== undefined &&
        canBuildMeld(removeMeld(state(), request.index), meld.kind, tile)
      );
    }
    return canSetIndicator(state(), request.slot, request.index, tile);
  };

  const pickLabel = (): string | undefined => {
    const request = pick();
    if (request === null) {
      return undefined;
    }
    if (request.type === 'meld') {
      return `选择${MELD_LABELS[request.kind]}的起始牌`;
    }
    if (request.type === 'meldTile') {
      const meld = state().melds[request.index];
      return meld === undefined
        ? '选择起始牌'
        : `更换${MELD_LABELS[meld.kind]}的起始牌`;
    }
    return request.slot === 'dora' ? '选择表ドラ表示牌' : '选择裏ドラ表示牌';
  };

  const handlePick = (tile: Tile): void => {
    const request = pick();
    if (request !== null) {
      if (request.type === 'dora') {
        update(input => setIndicator(input, request.slot, request.index, tile));
      } else if (request.type === 'meld') {
        update(input => {
          const meld = buildMeld(input, request.kind, tile);
          return meld === undefined ? input : addMeld(input, meld);
        });
      } else {
        update(input => replaceMeldTile(input, request.index, tile));
      }
      setPick(null);
      return;
    }
    if (winningPick()) {
      setWinningPick(false);
      return;
    }
    update(input => appendTile(input, tile));
  };

  const repicking = (): number => {
    const request = pick();
    return request?.type === 'meldTile' ? request.index : -1;
  };

  const patchSituation = (patch: SituationPatch): void => {
    update(input => applySituationPatch(input, patch));
  };

  const openMeldPick = (kind: MeldKind): void => {
    setWinningPick(false);
    setActionIndex(-1);
    setPick({ kind, type: 'meld' });
  };

  return (
    <section
      aria-label="手牌输入"
      class="flex flex-col gap-3"
      onPointerDown={event => {
        if (!winningPick()) {
          return;
        }
        const target = event.target;
        if (
          target instanceof HTMLElement &&
          target.closest(
            '[data-hand-tile], [data-palette-tile], [data-win-pick]',
          ) !== null
        ) {
          return;
        }
        setWinningPick(false);
      }}
    >
      <div class="flex flex-wrap items-center gap-2">
        <SegmentedControl<RuleKind>
          label="规则"
          onChange={selectRule}
          options={[
            { label: '四麻', value: 'yonma' },
            { label: '三麻', value: 'sanma' },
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
          ? 快捷键
        </Button>
      </div>

      <Show when={confirmRule()}>
        {rule => (
          <div
            aria-label="确认切换规则"
            class="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-[var(--danger)] bg-[var(--danger-soft)] p-2"
            role="alert"
          >
            <span class="text-xs text-[var(--danger)]">
              切换为{rule() === 'sanma' ? '三麻' : '四麻'}
              会清空手牌、副露与表示牌。
            </span>
            <div class="ml-auto flex gap-1">
              <Button onClick={confirmRuleSwitch} size="sm" variant="danger">
                切换
              </Button>
              <Button
                onClick={() => {
                  setConfirmRule(null);
                }}
                size="sm"
                variant="ghost"
              >
                取消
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
            <h2 class="m-0 text-sm font-semibold">手牌</h2>
            <span class="text-xs text-[var(--text-muted)]">
              还需 {remainingTiles(props.value)} 张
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
              清空
            </Button>
          </div>
          <MeldList
            disabled={props.disabled}
            onChangeFrom={(index, from) => {
              update(input => setMeldFrom(input, index, from));
            }}
            onRemove={index => {
              update(input => removeMeld(input, index));
            }}
            onRepick={index => {
              setWinningPick(false);
              setPick({ index, type: 'meldTile' });
            }}
            repicking={repicking()}
            value={props.value}
          />
          <HandArea
            actionIndex={actionIndex()}
            disabled={props.disabled}
            onCloseActions={() => {
              setActionIndex(-1);
            }}
            onMarkWinning={index => {
              update(input => markWinningTile(input, index));
              setWinningPick(false);
            }}
            onOpenActions={index => {
              setWinningPick(false);
              setPick(null);
              setActionIndex(index);
            }}
            onRemove={ref => {
              update(input => removeTile(input, ref));
            }}
            onToggleRed={ref => {
              update(input => toggleRedFive(input, ref));
            }}
            onToggleWinningPick={() => {
              setPick(null);
              setActionIndex(-1);
              setWinningPick(previous => !previous);
            }}
            value={props.value}
            winningPick={winningPick()}
          />
          <div class="flex flex-wrap items-center gap-1">
            <span class="text-xs font-semibold text-[var(--text-muted)]">
              副露
            </span>
            <MeldActions
              disabled={props.disabled}
              onAdd={openMeldPick}
              value={props.value}
            />
          </div>
          <Show when={visibleIssues().length > 0}>
            {/* The result rail owns the announced copy of these problems. */}
            <ul
              aria-label="输入问题"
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
              setWinningPick(false);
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
