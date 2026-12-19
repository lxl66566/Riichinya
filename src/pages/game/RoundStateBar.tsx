import { For, type JSX } from 'solid-js';

import Button from '../../components/ui/Button';
import { seatLabel } from '../../i18n/terms';
import { useLocale, useMessages } from '../../i18n/use-messages';
import {
  dealerSeatIndex,
  type Session,
  sessionSeatList,
} from '../../store/sessions';
import { roundLabelText } from './round-state';

export interface RoundStateBarProps {
  onAdjust: () => void;
  onRenchan: () => void;
  onRotate: () => void;
  session: Session;
}

/** Current dealer, round and seat mapping; edits only affect later records. */
function RoundStateBar(props: RoundStateBarProps): JSX.Element {
  const t = useMessages();
  const locale = useLocale();
  const dealerName = (): string =>
    props.session.players[dealerSeatIndex(props.session)]?.name ?? '';

  return (
    <section class="game-section">
      <header class="game-section-head">
        <h2 class="game-section-title">{t().roundStateTitle}</h2>
        <div class="game-actions">
          <Button onClick={props.onRenchan} size="sm" variant="ghost">
            {t().roundStateRenchan}
          </Button>
          <Button onClick={props.onRotate} size="sm" variant="ghost">
            {t().roundStateRotate}
          </Button>
          <Button onClick={props.onAdjust} size="sm" variant="ghost">
            {t().roundStateAdjust}
          </Button>
        </div>
      </header>

      <p class="m-0 text-[13px] font-semibold tabular-nums">
        {roundLabelText(props.session)} · {String(props.session.honba)}
        {t().honba} · {t().shareDealer} {dealerName()}
      </p>

      <div
        aria-label={t().roundStateSeats}
        class="flex flex-wrap gap-1.5"
        role="group"
      >
        <For each={sessionSeatList(props.session)}>
          {item => (
            <span class="game-chip game-chip--neutral">
              <span class="opacity-80">
                {seatLabel(item.direction, locale())}
              </span>
              <span>{item.player.name}</span>
              {item.player.id === props.session.dealerPlayerId ? (
                <span class="font-semibold">{t().dealerShort}</span>
              ) : undefined}
            </span>
          )}
        </For>
      </div>

      <p class="m-0 text-xs text-[var(--text-muted)]">{t().roundStateHint}</p>
    </section>
  );
}

export default RoundStateBar;
