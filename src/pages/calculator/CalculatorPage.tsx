import { createMemo, onCleanup, untrack, type JSX } from 'solid-js';

import { scoreHand } from '../../core/scoring';
import type { HandInput, ScoreResult } from '../../core/types';
import { getSessionsStore } from '../../store/sessions';
import { getSettingsStore } from '../../store/settings';
import { activeSessionId, resolveActiveSession } from '../game/active-session';
import { createHandHistory } from './hand-history';
import { createHandInputDraft, validateHandInput } from './input-state';
import HandInputPanel from './input/HandInputPanel';
import { sessionSituationPatch } from './input/session-defaults';
import ResultPanel from './result/ResultPanel';

function CalculatorPage(): JSX.Element {
  const settings = getSettingsStore();
  const sessions = getSessionsStore();
  const defaults = untrack(() => {
    const session = resolveActiveSession(sessions.value(), activeSessionId());
    return session === undefined ? undefined : sessionSituationPatch(session);
  });
  const draft = createHandInputDraft(
    untrack(() => settings.value().rule),
    undefined,
    defaults,
  );
  const history = createHandHistory({
    initial: draft.value(),
    onCommit: state => {
      draft.set(state);
    },
  });
  // Pages remount on route change; dropping the draft's persistence listeners
  // keeps each visit from leaking them.
  onCleanup(() => {
    draft.dispose();
  });

  const input = (): HandInput => history.value();
  const issues = createMemo(() =>
    validateHandInput(input(), settings.value().locale),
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
    <div class="flex flex-col gap-4">
      <div class="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div class="min-w-0">
          <HandInputPanel
            canRedo={history.canRedo()}
            canUndo={history.canUndo()}
            issues={issues()}
            onChange={next => {
              history.set(next);
            }}
            onRedo={() => {
              history.redo();
            }}
            onUndo={() => {
              history.undo();
            }}
            value={history.value()}
          />
        </div>
        <ResultPanel hand={input()} issues={issues()} result={result()} />
      </div>
    </div>
  );
}

export default CalculatorPage;
