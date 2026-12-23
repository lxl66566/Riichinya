import { createMemo, onCleanup, untrack, type JSX } from 'solid-js';

import { scoreHand } from '../../core/scoring';
import type { HandInput, ScoreResult } from '../../core/types';
import { getSessionsStore } from '../../store/sessions';
import { getSettingsStore } from '../../store/settings';
import { activeSessionId, resolveActiveSession } from '../game/active-session';
import { createHandHistory, sameHand, type HandHistory } from './hand-history';
import {
  createHandInputDraft,
  reportDraftWriteState,
  trackDraftWriteState,
  validateHandInput,
  type HandInputDraft,
} from './input-state';
import HandInputPanel from './input/HandInputPanel';
import { sessionSituationPatch } from './input/session-defaults';
import ResultPanel from './result/ResultPanel';
import { HandRuleContext } from './rule-context';

// The page remounts on every route switch, so the undo stacks live at module
// scope and commits write into the draft of the current visit.
let sharedHistory: HandHistory | undefined;
let activeDraft: HandInputDraft | undefined;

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
  const history = (sharedHistory ??= createHandHistory({
    initial: draft.value(),
    onCommit: state => {
      activeDraft?.set(state);
    },
  }));
  // Session defaults or another tab can change the restored draft; the stacks
  // stay only while the restored hand matches the last recorded state.
  if (!sameHand(history.value(), draft.value())) {
    history.reset(draft.value());
  }
  activeDraft = draft;
  trackDraftWriteState(draft);
  // Pages remount on route change; dropping the draft's persistence listeners
  // keeps each visit from leaking them, and the final flush reports its result.
  onCleanup(() => {
    draft.dispose();
    reportDraftWriteState(draft);
    if (activeDraft === draft) {
      activeDraft = undefined;
    }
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
        <HandRuleContext.Provider value={() => input().rule}>
          <ResultPanel hand={input()} issues={issues()} result={result()} />
        </HandRuleContext.Provider>
      </div>
    </div>
  );
}

export default CalculatorPage;
