import { createMemo, untrack, type JSX } from 'solid-js';

import { scoreHand } from '../../core/scoring';
import type { HandInput, ScoreResult } from '../../core/types';
import { useMessages } from '../../i18n/use-messages';
import { getSettingsStore } from '../../store/settings';
import { createHandInputDraft, validateHandInput } from './input-state';
import type { HandState } from './input/hand';
import HandInputPanel from './input/HandInputPanel';
import ResultPanel from './result/ResultPanel';

import './calculator.css';

function CalculatorPage(): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const draft = createHandInputDraft(untrack(() => settings.value().rule));

  const input = (): HandInput => toHandInput(draft.value());
  const issues = createMemo(() =>
    validateHandInput(draft.value(), settings.value().locale),
  );
  const result = createMemo<ScoreResult>(() => {
    try {
      return scoreHand(input());
    } catch (caught) {
      return {
        errors: [caught instanceof Error ? caught.message : String(caught)],
        interpretations: [],
        valid: false,
      };
    }
  });

  return (
    <div class="calc-page">
      <header class="calc-page-head">
        <h1 class="calc-page-title">{t().calcTitle}</h1>
        <p class="calc-page-subtitle">{t().calcSubtitle}</p>
      </header>
      <div class="calc-layout">
        <div class="calc-input">
          <HandInputPanel
            onChange={next => {
              draft.set(next);
            }}
            value={draft.value()}
          />
        </div>
        <ResultPanel hand={input()} issues={issues()} result={result()} />
      </div>
    </div>
  );
}

/** The draft marker is not part of the scoring contract. */
function toHandInput(hand: HandState): HandInput {
  const { winningTileSet: _winningTileSet, ...input } = hand;
  return input;
}

export default CalculatorPage;
