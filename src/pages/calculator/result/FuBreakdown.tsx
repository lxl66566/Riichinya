/** Fu rows with the raw and rounded total, expanded by default. */
import { For, Show, type JSX } from 'solid-js';

import type { ScoreInterpretation, WinMethod } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import { getSettingsStore } from '../../../store/settings';
import { fixedFuNotes, fuEntryText, isYakumanInterpretation } from './labels';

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

  // Yakuman payouts depend only on the tier, so fu rows add no information.
  return (
    <Show when={!isYakumanInterpretation(props.interpretation)}>
      <details
        class="calc-disclosure border-t border-[var(--surface-sunken)] pt-3"
        open
      >
        <summary class="calc-section-head cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <span class="calc-section-title">{t().fuBreakdownTitle}</span>
          <span class="flex items-baseline gap-1.5">
            <span class="calc-section-hint">
              {String(props.interpretation.fu)}
              {t().fuColumn}
            </span>
            <span
              aria-hidden="true"
              class="calc-disclosure-icon i-lucide-chevron-down h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
            />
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
                  <td>{entry.value}</td>
                </tr>
              )}
            </For>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{t().fuTotal}</th>
              <td>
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
    </Show>
  );
}

export default FuBreakdown;
