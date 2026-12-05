/** 三麻 differences panel. */
import { For, type JSX } from 'solid-js';

import { useMessages } from '../../i18n/use-messages';

export interface SanmaPanelProps {
  class?: string;
}

function SanmaPanel(props: SanmaPanelProps): JSX.Element {
  const t = useMessages();

  return (
    <section class={props.class} id="reference-sanma">
      <h2 class="ref-heading pt-3 text-base font-bold">{t().refPanelSanma}</h2>
      <ul class="grid grid-cols-[minmax(0,1fr)] gap-2 pt-3 min-[640px]:grid-cols-2">
        <For each={t().refSanmaNotes}>
          {note => (
            <li class="flex flex-wrap items-baseline gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2.5 text-[13px] text-[var(--text)]">
              <span class="shrink-0 font-semibold text-[var(--accent)]">
                {note.term}
              </span>
              <span>{note.value}</span>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}

export default SanmaPanel;
