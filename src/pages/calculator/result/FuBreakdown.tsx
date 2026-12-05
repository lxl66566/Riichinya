/** Collapsible fu rows with the raw and rounded total. */
import { For, Show, type JSX } from 'solid-js';

import type { ScoreInterpretation, WinMethod } from '../../../core/types';
import { fixedFuNotes, fuEntryText } from './labels';

export interface FuBreakdownProps {
  interpretation: ScoreInterpretation;
  winMethod: WinMethod;
}

function FuBreakdown(props: FuBreakdownProps): JSX.Element {
  const notes = () => fixedFuNotes(props.interpretation, props.winMethod);

  return (
    <details class="calc-details">
      <summary class="calc-details-summary">
        <span>符内訳</span>
        <span class="calc-section-hint">
          {String(props.interpretation.fu)}符
        </span>
      </summary>
      <table class="calc-fu-table">
        <thead>
          <tr>
            <th scope="col">项目</th>
            <th scope="col">符</th>
          </tr>
        </thead>
        <tbody>
          <For each={fuEntryText(props.interpretation)}>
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
            <th scope="row">合计</th>
            <td class="calc-fu-value">
              {props.interpretation.rawFu === props.interpretation.fu
                ? `${String(props.interpretation.fu)}符`
                : `${String(props.interpretation.rawFu)} → ${String(props.interpretation.fu)}符`}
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
