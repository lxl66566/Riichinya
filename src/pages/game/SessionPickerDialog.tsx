/** Picks one session from a searchable vertical list; the row switches the tab. */
import { For, Show, createMemo, createSignal, type JSX } from 'solid-js';

import Dialog from '../../components/ui/Dialog';
import { useMessages } from '../../i18n/use-messages';
import { type Session } from '../../store/sessions';

export interface SessionPickerDialogProps {
  /** Row marked as the session the page currently shows. */
  activeId: string;
  onClose: () => void;
  onSelect: (id: string) => void;
  sessions: readonly Session[];
}

function SessionPickerDialog(props: SessionPickerDialogProps): JSX.Element {
  const t = useMessages();
  const [query, setQuery] = createSignal('');

  /** Case-insensitive substring on the session name. */
  const matches = createMemo(() => {
    const text = query().trim().toLowerCase();
    if (text === '') {
      return props.sessions;
    }
    return props.sessions.filter(session =>
      session.name.toLowerCase().includes(text),
    );
  });

  return (
    <Dialog onClose={props.onClose} open title={t().sessionListLabel}>
      <div class="flex flex-col gap-3">
        <input
          aria-label={t().sessionSearchAria}
          autofocus
          class="ui-field text-sm"
          onInput={event => {
            setQuery(event.currentTarget.value);
          }}
          placeholder={t().sessionSearchPlaceholder}
          type="search"
          value={query()}
        />
        <p class="text-xs text-[var(--text-muted)]" role="status">
          {matches().length === 0
            ? t().sessionSearchEmpty
            : t().sessionCountLabel(matches().length)}
        </p>
        <Show when={matches().length > 0}>
          <ul class="game-picker-list">
            <For each={matches()}>
              {session => (
                <li>
                  <button
                    aria-current={
                      session.id === props.activeId ? 'true' : undefined
                    }
                    class="game-picker-item"
                    onClick={() => {
                      props.onSelect(session.id);
                    }}
                    type="button"
                  >
                    <span class="game-picker-name truncate">
                      {session.name}
                    </span>
                    <span class="game-picker-meta">
                      {t().ruleName(session.rule)} ·{' '}
                      {t().playerCount(session.players.length)} ·{' '}
                      {t().logCount(session.entries.length)}
                    </span>
                  </button>
                </li>
              )}
            </For>
          </ul>
        </Show>
      </div>
    </Dialog>
  );
}

export default SessionPickerDialog;
