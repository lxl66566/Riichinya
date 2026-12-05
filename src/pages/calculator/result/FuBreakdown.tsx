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
    <details class="calc-details">
      <summary class="calc-details-summary">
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
            <th scope="col">{t().fuColumn}</th>
          </tr>
        </thead>
        <tbody>
          <For
            each={fuEntryText(props.interpretation, settings.value().locale)}
          >
            {entry => (
              <tr>
                <td>{entry.label}</td>
                <td class="calc-fu-value">{entry.value}</td>
              </tr>
            )}
          </For>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{t().fuTotal}</th>
            <td class="calc-fu-value">
              {props.interpretation.rawFu === props.interpretation.fu
                ? `${String(props.interpretation.fu)}${t().fuColumn}`
                : `${String(props.interpretation.rawFu)} → ${String(props.interpretation.fu)}${t().fuColumn}`}
            </td>
          </tr>
        </tfoot>
      </table>
      <Show when={notes().length > 0}>
        <ul class="calc-fu-notes">
          <For each={notes()}>{note => <li>{note}</li>}</For>
        </ul>
      </Show>
    </details>
  );
}

export default FuBreakdown;
