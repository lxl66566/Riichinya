import { createMemo, createSignal, onCleanup, Show, type JSX } from 'solid-js';

import Button from '../../../components/ui/Button';
import { cx } from '../../../components/ui/cx';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import type { HandInput, RuleKind, Tile } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import DoraSection from './DoraSection';
import {
  appendTile,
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
import { tileBlockText } from './tile-block-text';
import { flyAppendedTiles } from './tile-flight';
import { type TileBlockReason, appendBlockReason } from './tile-limits';
import TilePalette, { type PalettePick } from './TilePalette';
import { useHandShortcuts } from './useHandShortcuts';
import { type HandIssue, visibleHandIssues } from './validate';

export interface HandInputPanelProps {
  canRedo: boolean;
  canUndo: boolean;
  issues: readonly HandIssue[];
  onChange: (next: HandInput) => void;
  onRedo: () => void;
  onUndo: () => void;
  value: HandInput;
}

type PaletteNotice =
  | { count: number; kind: 'rejected' }
  | { kind: 'blocked'; reason: TileBlockReason };

const PALETTE_NOTICE_MS = 3000;

const CARD =
  'flex flex-col gap-2 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-3';

/**
 * Hand input surface: palette, tile tray, melds, dora and situation. All
 * mutations go through the pure helpers of the input modules.
 */
function HandInputPanel(props: HandInputPanelProps): JSX.Element {
  const t = useMessages();
  const [confirmRule, setConfirmRule] = createSignal<null | RuleKind>(null);
  const [paletteNotice, setPaletteNotice] = createSignal<PaletteNotice>();
  let tray: HTMLDivElement | undefined;
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;

  const state = (): HandState => asHandState(props.value);
  const update = (mutate: (input: HandState) => HandState): void => {
    const current = state();
    const mutated = mutate(current);
    if (mutated === current) {
      return;
    }
    props.onChange(reconcile(mutated));
  };
  const visibleIssues = createMemo(() =>
    visibleHandIssues(props.value, props.issues),
  );
  const errors = createMemo(() =>
    visibleIssues().filter(issue => issue.level === 'error'),
  );
  /** Single-line status under the tray; the disclosure lists every problem. */
  const status = createMemo(() => {
    const problems = visibleIssues().map(issue => issue.message);
    if (problems.length === 0) {
      return undefined;
    }
    return {
      error: visibleIssues().some(issue => issue.level === 'error'),
      message: problems.join('；'),
      problems,
    };
  });
  const clearPaletteNotice = (): void => {
    if (noticeTimer !== undefined) {
      clearTimeout(noticeTimer);
      noticeTimer = undefined;
    }
    setPaletteNotice(undefined);
  };
  const showPaletteNotice = (notice: PaletteNotice): void => {
    clearPaletteNotice();
    setPaletteNotice(notice);
    noticeTimer = setTimeout(() => {
      noticeTimer = undefined;
      setPaletteNotice(undefined);
    }, PALETTE_NOTICE_MS);
  };
  onCleanup(clearPaletteNotice);
  const paletteNoticeText = (): string | undefined => {
    const notice = paletteNotice();
    if (notice === undefined) {
      return undefined;
    }
    return notice.kind === 'blocked'
      ? tileBlockText(t(), notice.reason)
      : t().paletteRejected(notice.count);
  };
  const shortcuts = useHandShortcuts({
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
    // The draft stores its own rule; the settings default only seeds a fresh
    // calculator, so switching here leaves the default untouched.
    update(input => switchRule(input, rule));
  };

  const selectRule = (rule: RuleKind): void => {
    if (rule === props.value.rule) {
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
    const rejected = picks.length - landings.length;
    if (rejected > 0) {
      showPaletteNotice({ count: rejected, kind: 'rejected' });
    } else {
      clearPaletteNotice();
    }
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
    flyAppendedTiles(flights, tray);
  };
  /** Block reason for one palette face, counting the faces of this gesture first. */
  const paletteBlocked = (
    tile: Tile,
    pending: readonly Tile[],
  ): TileBlockReason | undefined => {
    const current = pending.reduce<HandState>(
      (input, earlier) => appendTile(input, earlier),
      state(),
    );
    return appendBlockReason(current, tile);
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

      <div class="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:items-start">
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
              disabled={!props.canUndo}
              onClick={() => {
                props.onUndo();
              }}
              size="sm"
              variant="ghost"
            >
              {t().undoAction}
            </Button>
            <Button
              disabled={!props.canRedo}
              onClick={() => {
                props.onRedo();
              }}
              size="sm"
              variant="ghost"
            >
              {t().redoAction}
            </Button>
            <Button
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
            onTray={node => {
              tray = node;
            }}
            status={status()}
            value={props.value}
          />
        </section>

        <div class="lg:col-span-2">
          <TilePalette
            blocked={paletteBlocked}
            buffer={shortcuts.buffer()}
            notice={paletteNoticeText()}
            onBlocked={reason => {
              showPaletteNotice({ kind: 'blocked', reason });
            }}
            onPick={pickTiles}
            rule={props.value.rule}
          />
        </div>

        <div class="lg:col-start-1 lg:row-start-3">
          <SituationPanel onPatch={patchSituation} value={props.value} />
        </div>

        <div class="lg:col-start-2 lg:row-start-3">
          <DoraSection onUpdate={update} value={props.value} />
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
