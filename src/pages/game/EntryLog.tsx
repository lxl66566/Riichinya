import { For, Show, createMemo, type JSX } from 'solid-js';

import Badge, { type BadgeTone } from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import {
  type EntryKind,
  type Session,
  type SessionEntry,
} from '../../store/sessions';
import { deltaTone, signedPoints } from './deltas';

export interface EntryLogProps {
  onDelete: (entry: SessionEntry) => void;
  onEdit: (entry: SessionEntry) => void;
  session: Session;
}

interface KindBadge {
  label: string;
  tone: BadgeTone;
}

const KIND_BADGES: Record<EntryKind, KindBadge> = {
  adjust: { label: '修正', tone: 'danger' },
  draw: { label: '流局', tone: 'neutral' },
  hand: { label: '和了', tone: 'success' },
  riichi: { label: '立直', tone: 'accent' },
};

function EntryLog(props: EntryLogProps): JSX.Element {
  const entries = createMemo(() => props.session.entries.toReversed());

  return (
    <section class="game-section">
      <header class="game-section-head">
        <h2 class="game-section-title">记录</h2>
        <span class="game-section-hint">共 {entries().length} 条</span>
      </header>

      <Show
        fallback={
          <p class="game-log-empty">
            还没有记录，用「快速和了」或「手动录入」开始记分。
          </p>
        }
        when={entries().length > 0}
      >
        <ol aria-label="记分记录" class="game-log">
          <For each={entries()}>
            {entry => (
              <li class="game-log-row">
                <div class="game-log-head">
                  <Badge tone={KIND_BADGES[entry.kind].tone}>
                    {KIND_BADGES[entry.kind].label}
                  </Badge>
                  <span class="game-log-label">{entry.label}</span>
                </div>
                <div class="game-log-actions">
                  <Button
                    onClick={() => {
                      props.onEdit(entry);
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    编辑
                  </Button>
                  <Button
                    onClick={() => {
                      props.onDelete(entry);
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    删除
                  </Button>
                </div>
                <div class="game-chips">
                  <For each={props.session.players}>
                    {player => {
                      const delta = entry.deltas[player.id] ?? 0;
                      return (
                        <span
                          class={`game-chip game-chip--${deltaTone(delta)}`}
                        >
                          <span class="game-chip-name">{player.name}</span>
                          <span>{signedPoints(delta)}</span>
                        </span>
                      );
                    }}
                  </For>
                  <Show when={entry.potDelta !== 0}>
                    <span
                      class={`game-chip game-chip--${deltaTone(entry.potDelta)}`}
                    >
                      <span class="game-chip-name">供托</span>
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
