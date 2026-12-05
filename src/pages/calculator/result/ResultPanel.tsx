/** Result rail: multiple interpretations, copy text and the session bridge. */
import { createMemo, createSignal, For, Show, type JSX } from 'solid-js';

import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import type { HandInput, ScoreResult } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import { localizeEngineError } from '../../../i18n/validation';
import { getSettingsStore } from '../../../store/settings';
import ApplyHandDialog from '../apply/ApplyHandDialog';
import type { HandIssue } from '../input/validate';
import { createAnnouncedText } from '../live-text';
import { copyText } from './copy-text';
import FuBreakdown from './FuBreakdown';
import HandDisplay from './HandDisplay';
import ResultCard from './ResultCard';
import YakuList from './YakuList';

export interface ResultPanelProps {
  hand: HandInput;
  issues: readonly HandIssue[];
  result: ScoreResult;
}

interface CopyStatus {
  text: string;
  tone: 'danger' | 'success';
}

interface ProblemListProps {
  ariaLabel: string;
  problems: readonly string[];
}

/**
 * Problems blocking a result. The visible list updates immediately; the
 * `role="alert"` copy is debounced, so a burst of keystrokes is announced once
 * and the same text is never spoken twice.
 */
function ProblemList(props: ProblemListProps): JSX.Element {
  const announced = createAnnouncedText(() => props.problems.join('；'));
  return (
    <>
      <div class="calc-sr" role="alert">
        {announced()}
      </div>
      <ul aria-label={props.ariaLabel} class="calc-problems">
        <For each={props.problems}>{problem => <li>{problem}</li>}</For>
      </ul>
    </>
  );
}

function ResultPanel(props: ResultPanelProps): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const [selected, setSelected] = createSignal(0);
  const [copyStatus, setCopyStatus] = createSignal<CopyStatus>();
  const [applyOpen, setApplyOpen] = createSignal(false);
  const locale = (): 'ja' | 'zh' => settings.value().locale;

  const interpretations = (): ScoreResult['interpretations'] =>
    props.result.interpretations;
  const activeIndex = (): number =>
    Math.min(selected(), Math.max(0, interpretations().length - 1));
  const active = createMemo(
    () => interpretations()[activeIndex()] ?? props.result.best,
  );
  const problems = createMemo(() => {
    const reported = props.issues
      .filter(issue => issue.level === 'error')
      .map(issue => issue.message);
    // A rejected hand is already reported with localized text; the engine only
    // adds its own problems for input that passed validation.
    const engine =
      reported.length > 0
        ? []
        : props.result.errors.map(error =>
            localizeEngineError(error, locale()),
          );
    return [...new Set([...reported, ...engine])].slice(0, 6);
  });
  const warnings = createMemo(() =>
    props.issues
      .filter(issue => issue.level === 'warning')
      .map(issue => issue.message),
  );

  const handleCopy = async (): Promise<void> => {
    const interpretation = active();
    if (interpretation === undefined) {
      return;
    }
    try {
      await navigator.clipboard.writeText(
        copyText({
          hand: props.hand,
          interpretation,
          locale: locale(),
        }),
      );
      setCopyStatus({ text: t().resultCopied, tone: 'success' });
    } catch {
      setCopyStatus({
        text: t().resultCopyFailed,
        tone: 'danger',
      });
    }
  };

  return (
    <section aria-label={t().resultRegion} class="calc-result">
      <Show
        fallback={
          <div class="calc-card calc-empty">
            <h2 class="calc-result-title">{t().resultTitle}</h2>
            <p class="calc-empty-text">{t().resultEmptyHint}</p>
            <div class="calc-empty-status">
              <Show when={problems().length > 0}>
                <ProblemList
                  ariaLabel={t().problemAria}
                  problems={problems()}
                />
              </Show>
            </div>
          </div>
        }
        when={active()}
      >
        {interpretation => (
          <>
            <Show when={interpretations().length > 1}>
              <div class="calc-interpretations">
                <span class="calc-section-hint">
                  {t().bestReading(activeIndex() + 1, interpretations().length)}
                </span>
                <SegmentedControl
                  label={t().bestReading(
                    activeIndex() + 1,
                    interpretations().length,
                  )}
                  onChange={value => {
                    setSelected(Number(value));
                  }}
                  options={interpretations().map((_, index) => ({
                    label: `#${String(index + 1)}`,
                    value: String(index),
                  }))}
                  value={String(activeIndex())}
                />
              </div>
            </Show>

            <div class="calc-card">
              <h2 class="calc-result-title">{t().resultTitle}</h2>
              <ResultCard hand={props.hand} interpretation={interpretation()} />
              <HandDisplay
                interpretation={interpretation()}
                winningTile={props.hand.winningTile}
              />
              <YakuList interpretation={interpretation()} />
              <FuBreakdown
                interpretation={interpretation()}
                winMethod={props.hand.winMethod}
              />

              <div class="calc-actions">
                <Button
                  onClick={() => {
                    void handleCopy();
                  }}
                  size="sm"
                  variant="ghost"
                >
                  {t().resultCopy}
                </Button>
                <Button
                  onClick={() => {
                    setApplyOpen(true);
                  }}
                  size="sm"
                >
                  {t().resultApply}
                </Button>
              </div>

              <Show when={copyStatus()}>
                {status => (
                  <div class="calc-status">
                    <Badge tone={status().tone}>{status().text}</Badge>
                  </div>
                )}
              </Show>

              <Show when={warnings().length > 0}>
                <ul aria-label={t().warningAria} class="calc-warnings">
                  <For each={warnings()}>{warning => <li>{warning}</li>}</For>
                </ul>
              </Show>
            </div>

            <Show when={applyOpen()}>
              <ApplyHandDialog
                hand={props.hand}
                interpretation={interpretation()}
                onClose={() => {
                  setApplyOpen(false);
                }}
              />
            </Show>
          </>
        )}
      </Show>
    </section>
  );
}

export default ResultPanel;
