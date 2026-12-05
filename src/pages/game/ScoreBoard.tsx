import { For, createMemo, type JSX } from 'solid-js';

import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { cx } from '../../components/ui/cx';
import {
  rankPlayers,
  type RankedTotal,
  type Session,
  UMA_UNIT,
} from '../../store/sessions';
import { formatPoints, signedPoints } from './deltas';

export interface ScoreBoardProps {
  /** Opens the one-tap correction dialog for the player. */
  onCorrect: (playerId: string) => void;
  /** Appends a 立直 entry that moves one stick into the pot. */
  onRiichi: (playerId: string) => void;
  session: Session;
}

interface BoardRow extends RankedTotal {
  last: boolean;
  projected: number;
  relative: number;
  uma: number;
}

function ScoreBoard(props: ScoreBoardProps): JSX.Element {
  const rows = createMemo<BoardRow[]>(() => {
    const ranked = rankPlayers(props.session);
    return ranked.map(row => {
      const uma = (props.session.uma[row.rank - 1] ?? 0) * UMA_UNIT;
      const relative = row.total - props.session.returnScore;
      return {
        ...row,
        last: row.rank === ranked.length,
        projected: relative + uma,
        relative,
        uma,
      };
    });
  });

  return (
    <section class="game-section">
      <header class="game-section-head">
        <h2 class="game-section-title">当前分数</h2>
        <span class="game-section-hint">
          返点 {formatPoints(props.session.returnScore)}
        </span>
      </header>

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
                <div class="game-actions">
                  <Button
                    onClick={() => {
                      props.onRiichi(row.playerId);
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    立直
                  </Button>
                  <Button
                    onClick={() => {
                      props.onCorrect(row.playerId);
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    改分
                  </Button>
                </div>
              </div>
              <div class="game-card-total">{formatPoints(row.total)}</div>
              <div class="game-card-meta">
                <span>返点差 {signedPoints(row.relative)}</span>
                <span>马点 {signedPoints(row.uma)}</span>
              </div>
              <div class="game-card-projected">
                预计 {signedPoints(row.projected)}
              </div>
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
              <th>马点</th>
              <th>预计</th>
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
                  <td>{signedPoints(row.uma)}</td>
                  <td>{signedPoints(row.projected)}</td>
                  <td>
                    <div class="game-actions">
                      <Button
                        onClick={() => {
                          props.onRiichi(row.playerId);
                        }}
                        size="sm"
                        variant="ghost"
                      >
                        立直
                      </Button>
                      <Button
                        onClick={() => {
                          props.onCorrect(row.playerId);
                        }}
                        size="sm"
                        variant="ghost"
                      >
                        改分
                      </Button>
                    </div>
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
