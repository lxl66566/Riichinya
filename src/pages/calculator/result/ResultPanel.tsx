/** Result rail: multiple interpretations, copy text and the session bridge. */
import {
  createMemo,
  createSignal,
  createEffect,
  For,
  Show,
  type JSX,
} from 'solid-js';

import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import type { HandInput, ScoreResult } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import { localizeEngineError } from '../../../i18n/validation';
import { getSettingsStore } from '../../../store/settings';
import ApplyHandDialog from '../apply/ApplyHandDialog';
import { isInputEmpty } from '../input/hand-state';
import { visibleHandIssues, type HandIssue } from '../input/validate';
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
      <div class="sr-only" role="alert">
        {announced()}
      </div>
      <ul
        aria-label={props.ariaLabel}
        class="pl-[18px] text-xs text-[var(--danger)]"
      >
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
  const [applyNotice, setApplyNotice] = createSignal<string>();
  const locale = (): 'ja' | 'zh' => settings.value().locale;

  const interpretations = (): ScoreResult['interpretations'] =>
    props.result.interpretations;
  // A stored interpretation choice must not jump a later hand to the same
  // index, so the choice resets whenever the number of readings changes.
  createEffect((previous: number | undefined) => {
    const count = interpretations().length;
    if (previous !== undefined && previous !== count) {
      setSelected(0);
    }
    return count;
  });
  const activeIndex = (): number =>
    Math.min(selected(), Math.max(0, interpretations().length - 1));
  const active = createMemo(
    () => interpretations()[activeIndex()] ?? props.result.best,
  );
  const visibleIssues = createMemo(() =>
    visibleHandIssues(props.hand, props.issues),
  );
  const problems = createMemo(() => {
    const reported = visibleIssues()
      .filter(issue => issue.level === 'error')
      .map(issue => issue.message);
    // An empty draft has nothing to report, and a rejected hand is already
    // reported with localized text; the engine only adds its own problems for
    // input that passed validation.
    const engine =
      reported.length > 0 || isInputEmpty(props.hand)
        ? []
        : props.result.errors.map(error =>
            localizeEngineError(error, locale()),
          );
    return [...new Set([...reported, ...engine])].slice(0, 6);
  });
  const warnings = createMemo(() =>
    visibleIssues()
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
    <section
      aria-label={t().resultRegion}
      class="min-w-0 lg:sticky lg:top-[calc(var(--header-h)+16px)] lg:max-h-[calc(100dvh-var(--header-h)-32px)] lg:overflow-y-auto lg:overscroll-contain"
    >
      <Show
        fallback={
          <div class="calc-card items-start">
            <h2 class="text-base font-bold">{t().resultTitle}</h2>
            <p class="text-sm text-[var(--text-muted)]">
              {t().resultEmptyHint}
            </p>
            <div>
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
              <div class="flex flex-col gap-1.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2.5">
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
              <h2 class="text-base font-bold">{t().resultTitle}</h2>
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

              <div class="flex flex-wrap gap-2">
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
                    setApplyNotice(undefined);
                    setApplyOpen(true);
                  }}
                  size="sm"
                >
                  {t().resultApply}
                </Button>
              </div>

              <Show when={applyNotice()}>
                {notice => (
                  <div class="flex" role="status">
                    <Badge tone="success">{notice()}</Badge>
                  </div>
                )}
              </Show>

              <Show when={copyStatus()}>
                {status => (
                  <div class="flex">
                    <Badge tone={status().tone}>{status().text}</Badge>
                  </div>
                )}
              </Show>

              <Show when={warnings().length > 0}>
                <ul
                  aria-label={t().warningAria}
                  class="pl-[18px] text-xs text-[var(--text-muted)]"
                >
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
                onRecorded={sessionName => {
                  setApplyNotice(t().applyRecorded(sessionName));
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
