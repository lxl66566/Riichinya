import { For, Show, createMemo, type JSX } from 'solid-js';

import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { cx } from '../../components/ui/cx';
import { type Session } from '../../store/sessions';
import { boardRows } from './board';
import { formatPoints, signedPoints } from './deltas';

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
        立直
      </Button>
      <Button
        onClick={() => {
          props.onCorrect(playerId);
        }}
        size="sm"
        variant="ghost"
      >
        改分
      </Button>
      <Button
        onClick={() => {
          props.onRename(playerId);
        }}
        size="sm"
        variant="ghost"
      >
        改名
      </Button>
    </>
  );

  return (
    <section class="game-section">
      <header class="game-section-head">
        <h2 class="game-section-title">当前分数</h2>
        <span class="game-section-hint">
          返点 {formatPoints(props.session.returnScore)}
        </span>
      </header>

      <Show when={!board().full}>
        <p class="game-warning">
          当前 {String(rows().length)}/{String(props.session.uma.length)}{' '}
          人，马点与预计要等满桌后才会显示。
        </p>
      </Show>

      <div class="game-cards">
        <For each={rows()}>
          {row => (
            <article
              class={cx(
                'game-card',
                row.rank === 1 && 'game-card--first',
                row.last && 'game-card--last',
              )}
            >
              <div class="game-card-head">
                <div class="game-card-id">
                  <Badge tone={row.rank === 1 ? 'accent' : 'neutral'}>
                    {row.rank}位
                  </Badge>
                  <span class="game-card-name">{row.playerName}</span>
                </div>
                <div class="game-actions">{rowActions(row.playerId)}</div>
              </div>
              <div class="game-card-total">{formatPoints(row.total)}</div>
              <div class="game-card-meta">
                <span>返点差 {signedPoints(row.relative)}</span>
                <Show when={row.uma !== undefined}>
                  <span>马点 {signedPoints(row.uma ?? 0)}</span>
                </Show>
              </div>
              <Show when={row.projected !== undefined}>
                <div class="game-card-projected">
                  预计 {signedPoints(row.projected ?? 0)}
                </div>
              </Show>
            </article>
          )}
        </For>
      </div>

      <div class="game-table-wrap">
        <table class="game-table">
          <thead>
            <tr>
              <th class="game-col-left">位</th>
              <th class="game-col-left">玩家</th>
              <th>点数</th>
              <th>返点差</th>
              <Show when={board().full}>
                <th>马点</th>
                <th>预计</th>
              </Show>
              <th>操作</th>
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
                  <td class="game-col-left">{row.rank}位</td>
                  <td class="game-col-left">{row.playerName}</td>
                  <td>{formatPoints(row.total)}</td>
                  <td>{signedPoints(row.relative)}</td>
                  <Show when={board().full}>
                    <td>{signedPoints(row.uma ?? 0)}</td>
                    <td>{signedPoints(row.projected ?? 0)}</td>
                  </Show>
                  <td>
                    <div class="game-actions">{rowActions(row.playerId)}</div>
                  </td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default ScoreBoard;
