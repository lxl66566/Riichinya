/** Collapsible fu rows with the raw and rounded total. */
import { For, Show, type JSX } from 'solid-js';

import type { ScoreInterpretation, WinMethod } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { fixedFuNotes, fuEntryText } from './labels';

export interface FuBreakdownProps {
  interpretation: ScoreInterpretation;
  winMethod: WinMethod;
}

function FuBreakdown(props: FuBreakdownProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const notes = (): string[] =>
    fixedFuNotes(
      props.interpretation,
      props.winMethod,
      settings.value().locale,
    );

  return (
    <details class="border-t border-[var(--surface-sunken)] pt-3">
      <summary class="flex cursor-pointer items-baseline justify-between gap-2 text-sm font-bold">
        <span>{t().fuBreakdownTitle}</span>
        <span class="calc-section-hint">
          {String(props.interpretation.fu)}
          {t().fuColumn}
        </span>
      </summary>
      <table class="calc-fu-table">
        <thead>
          <tr>
            <th scope="col">{t().fuItemColumn}</th>
            <th class="text-right" scope="col">
              {t().fuColumn}
            </th>
          </tr>
        </thead>
        <tbody>
          <For
            each={fuEntryText(props.interpretation, settings.value().locale)}
          >
            {entry => (
              <tr>
                <td>{entry.label}</td>
                <td class="text-right">{entry.value}</td>
              </tr>
            )}
          </For>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{t().fuTotal}</th>
            <td class="text-right">
              {props.interpretation.rawFu === props.interpretation.fu
                ? `${String(props.interpretation.fu)}${t().fuColumn}`
                : `${String(props.interpretation.rawFu)} → ${String(props.interpretation.fu)}${t().fuColumn}`}
            </td>
          </tr>
        </tfoot>
      </table>
      <Show when={notes().length > 0}>
        <ul class="mt-2 pl-[18px] text-xs text-[var(--text-muted)]">
          <For each={notes()}>{note => <li>{note}</li>}</For>
        </ul>
      </Show>
    </details>
  );
}

export default FuBreakdown;
