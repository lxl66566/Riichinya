import { createMemo, createSignal, For, Show, type JSX } from 'solid-js';

import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { cx } from '../../components/ui/cx';
import { useMessages } from '../../i18n/use-messages';
import { type Session } from '../../store/sessions';
import { boardRows } from './board';
import { formatPoints, signedPoints } from './deltas';
import ScoreBoardFullscreen from './ScoreBoardFullscreen';

export interface ScoreBoardProps {
  /** Opens the one-tap correction dialog for the player. */
  onCorrect: (playerId: string) => void;
  /** Opens the rename dialog for the player. */
  onRename: (playerId: string) => void;
  /** Appends a 立直 entry that moves one stick into the pot. */
  onRiichi: (playerId: string) => void;
  session: Session;
}

function ScoreBoard(props: ScoreBoardProps): JSX.Element {
  const t = useMessages();
  const [fullscreen, setFullscreen] = createSignal(false);
  const board = createMemo(() => boardRows(props.session));
  const rows = () => board().rows;

  const rowActions = (playerId: string): JSX.Element => (
    <>
      <Button
        onClick={() => {
          props.onRiichi(playerId);
        }}
        size="sm"
        variant="ghost"
      >
        {t().riichi}
      </Button>
      <Button
        onClick={() => {
          props.onCorrect(playerId);
        }}
        size="sm"
        variant="ghost"
      >
        {t().correctScoreAction}
      </Button>
      <Button
        onClick={() => {
          props.onRename(playerId);
        }}
        size="sm"
        variant="ghost"
      >
        {t().renameActionShort}
      </Button>
    </>
  );

  return (
    <section class="game-section">
      <header class="game-section-head">
        <h2 class="game-section-title">{t().currentScores}</h2>
        <div class="flex flex-wrap items-center justify-end gap-2">
          <span class="game-section-hint">
            {t().returnScoreLabel} {formatPoints(props.session.returnScore)}
          </span>
          <Button
            onClick={() => {
              setFullscreen(true);
            }}
            size="sm"
            variant="ghost"
          >
            <span aria-hidden="true" class="i-lucide-maximize-2 h-4 w-4" />
            {t().fullscreenEnter}
          </Button>
        </div>
      </header>

      <Show when={!board().full}>
        <p class="rounded-[var(--radius-md)] border border-dashed border-[var(--border-strong)] bg-[var(--surface-sunken)] px-3 py-2 text-[13px]">
          {t().boardWaiting(rows().length, props.session.uma.length)}
        </p>
      </Show>

      <div class="grid gap-2 min-[720px]:hidden">
        <For each={rows()}>
          {row => (
            <article
              class={cx(
                'flex flex-col gap-1.5 rounded-[var(--radius-md)] border p-3',
                row.rank === 1
                  ? 'border-[var(--accent)]'
                  : 'border-[var(--border)]',
                row.last
                  ? 'bg-[var(--surface-sunken)]'
                  : 'bg-[var(--surface-raised)]',
              )}
            >
              <div class="flex items-center justify-between gap-2">
                <div class="flex min-w-0 items-center gap-2">
                  <Badge tone={row.rank === 1 ? 'accent' : 'neutral'}>
                    {t().rankLabel(row.rank)}
                  </Badge>
                  <span class="text-[15px] font-semibold wrap-anywhere">
                    {row.playerName}
                  </span>
                </div>
                <div class="game-actions">{rowActions(row.playerId)}</div>
              </div>
              <div class="text-2xl leading-[1.1] font-bold tabular-nums">
                {formatPoints(row.total)}
              </div>
              <div class="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                <span>
                  {t().returnDiffColumn} {signedPoints(row.relative)}
                </span>
                <Show when={row.uma !== undefined}>
                  <span>
                    {t().umaLabel} {signedPoints(row.uma ?? 0)}
                  </span>
                </Show>
              </div>
              <Show when={row.projected !== undefined}>
                <div class="text-[13px] tabular-nums">
                  {t().projectedColumn} {signedPoints(row.projected ?? 0)}
                </div>
              </Show>
            </article>
          )}
        </For>
      </div>

      <div class="hidden min-[720px]:block">
        <table class="w-full border-collapse text-sm tabular-nums [&_td]:border-b [&_td]:border-[var(--border)] [&_td]:p-2 [&_th]:border-b [&_th]:border-[var(--border)] [&_th]:p-2 [&_tr:last-child_td]:border-b-0">
          <thead>
            <tr>
              <th class="text-left">{t().rankColumn}</th>
              <th class="text-left">{t().playerColumn}</th>
              <th class="text-right">{t().pointsColumn}</th>
              <th class="text-right">{t().returnDiffColumn}</th>
              <Show when={board().full}>
                <th class="text-right">{t().umaLabel}</th>
                <th class="text-right">{t().projectedColumn}</th>
              </Show>
              <th class="text-right">{t().actionColumn}</th>
            </tr>
          </thead>
          <tbody>
            <For each={rows()}>
              {row => (
                <tr
                  class={cx(
                    row.rank === 1 && 'game-row--first',
                    row.last && 'game-row--last',
                  )}
                >
                  <td class="text-left">{t().rankLabel(row.rank)}</td>
                  <td class="text-left">{row.playerName}</td>
                  <td class="text-right">{formatPoints(row.total)}</td>
                  <td class="text-right">{signedPoints(row.relative)}</td>
                  <Show when={board().full}>
                    <td class="text-right">{signedPoints(row.uma ?? 0)}</td>
                    <td class="text-right">
                      {signedPoints(row.projected ?? 0)}
                    </td>
                  </Show>
                  <td class="text-right">
                    <div class="game-actions">{rowActions(row.playerId)}</div>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>

      <Show when={fullscreen()}>
        <ScoreBoardFullscreen
          onClose={() => {
            setFullscreen(false);
          }}
          onRiichi={playerId => {
            props.onRiichi(playerId);
          }}
          session={props.session}
        />
      </Show>
    </section>
  );
}

export default ScoreBoard;
