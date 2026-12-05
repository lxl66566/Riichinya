/** 符 panel: how each fu component is decided. */
import { For, type JSX, Show } from 'solid-js';

import { FU_SECTIONS } from '../../core/fu-table';
import { fuRuleText, fuSectionLabel } from '../../i18n/reference-ja';
import { useLocale, useMessages } from '../../i18n/use-messages';

export interface FuPanelProps {
  class?: string;
}

function FuPanel(props: FuPanelProps): JSX.Element {
  const t = useMessages();
  const locale = useLocale();

  return (
    <section class={props.class} id="reference-fu">
      <h2 class="ref-heading pt-3 text-base font-bold">{t().refPanelFu}</h2>
      <table class="ref-table mt-2">
        <thead>
          <tr>
            <th class="w-16">{t().fuItemColumn}</th>
            <th>{t().refFuRuleColumn}</th>
            <th class="w-12">{t().refFuCountColumn}</th>
            <th>{t().refFuNoteColumn}</th>
          </tr>
        </thead>
        <tbody>
          <For each={FU_SECTIONS}>
            {section => (
              <For each={section.rows}>
                {(rule, index) => (
                  <tr>
                    <Show when={index() === 0}>
                      <th
                        class="align-middle font-normal"
                        rowSpan={section.rows.length}
                      >
                        {fuSectionLabel(section, locale())}
                      </th>
                    </Show>
                    <td>
                      <span class="inline-block">
                        {fuRuleText(rule, locale()).label}
                      </span>
                      <span class="block text-xs text-[var(--text-muted)]">
                        {rule.term}
                      </span>
                    </td>
                    <td>
                      {rule.fixed ? String(rule.fu) : `+${String(rule.fu)}`}
                    </td>
                    <td class="text-xs text-[var(--text-muted)]">
                      {fuRuleText(rule, locale()).note}
                    </td>
                  </tr>
                )}
              </For>
            )}
          </For>
        </tbody>
      </table>
      <p class="pt-2 text-xs text-[var(--text-muted)]">{t().refFuTotalHint}</p>
    </section>
  );
}

export default FuPanel;
