import { For, Show, createMemo, type JSX } from 'solid-js';

import Badge, { type BadgeTone } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { cx } from '../../components/ui/cx';
import { useLocale, useMessages } from '../../i18n/use-messages';
import {
  type EntryKind,
  type Session,
  type SessionEntry,
} from '../../store/sessions';
import { DELTA_CHIP_CLASS, deltaTone, signedPoints } from './deltas';
import { entryLogLabel } from './entry-detail';

export interface EntryLogProps {
  onDelete: (entry: SessionEntry) => void;
  onEdit: (entry: SessionEntry) => void;
  session: Session;
  /** Present while the last deletion can still be restored. */
  undo?: EntryLogUndo;
}

/** Undo affordance next to the log header, for the entry the store just dropped. */
export interface EntryLogUndo {
  /** Accessible name naming the entry the button restores. */
  label: string;
  onUndo: () => void;
}

interface KindBadge {
  label: 'kindAdjust' | 'kindDraw' | 'kindHand' | 'kindRiichi';
  tone: BadgeTone;
}

const KIND_BADGES: Record<EntryKind, KindBadge> = {
  adjust: { label: 'kindAdjust', tone: 'danger' },
  draw: { label: 'kindDraw', tone: 'neutral' },
  hand: { label: 'kindHand', tone: 'success' },
  riichi: { label: 'kindRiichi', tone: 'accent' },
};

function EntryLog(props: EntryLogProps): JSX.Element {
  const t = useMessages();
  const locale = useLocale();
  const entries = createMemo(() => props.session.entries.toReversed());

  return (
    <section class="game-section">
      <header class="game-section-head">
        <h2 class="game-section-title">{t().logTitle}</h2>
        <div class="flex items-center gap-2">
          <span class="game-section-hint">
            {t().logCount(entries().length)}
          </span>
          <Show when={props.undo}>
            {undo => (
              <Button
                ariaLabel={undo().label}
                onClick={undo().onUndo}
                size="sm"
                variant="ghost"
              >
                {t().undoAction}
              </Button>
            )}
          </Show>
        </div>
      </header>

      <Show
        fallback={
          <p class="text-[13px] text-[var(--text-muted)]">{t().logEmpty}</p>
        }
        when={entries().length > 0}
      >
        <ol aria-label={t().logAria} class="flex flex-col gap-2">
          <For each={entries()}>
            {entry => (
              <li class="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2.5">
                <div class="flex min-w-0 items-center gap-2">
                  <Badge tone={KIND_BADGES[entry.kind].tone}>
                    {t()[KIND_BADGES[entry.kind].label]}
                  </Badge>
                  <span class="font-semibold wrap-anywhere">
                    {entryLogLabel(entry, locale(), props.session.players)}
                  </span>
                </div>
                <div class="flex gap-1">
                  <Button
                    onClick={() => {
                      props.onEdit(entry);
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    {t().edit}
                  </Button>
                  <Button
                    onClick={() => {
                      props.onDelete(entry);
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    {t().remove}
                  </Button>
                </div>
                <div class="col-span-full flex flex-wrap gap-1.5">
                  <For each={props.session.players}>
                    {player => {
                      const delta = entry.deltas[player.id] ?? 0;
                      return (
                        <span
                          class={cx(
                            'game-chip',
                            DELTA_CHIP_CLASS[deltaTone(delta)],
                          )}
                        >
                          <span class="opacity-80">{player.name}</span>
                          <span>{signedPoints(delta)}</span>
                        </span>
                      );
                    }}
                  </For>
                  <Show when={entry.potDelta !== 0}>
                    <span
                      class={cx(
                        'game-chip',
                        DELTA_CHIP_CLASS[deltaTone(entry.potDelta)],
                      )}
                    >
                      <span class="opacity-80">{t().riichiSticks}</span>
                      <span>{signedPoints(entry.potDelta)}</span>
                    </span>
                  </Show>
                </div>
              </li>
            )}
          </For>
        </ol>
      </Show>
    </section>
  );
}

export default EntryLog;
