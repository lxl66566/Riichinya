/** Result rail: multiple interpretations, copy text and the session bridge. */
import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  type JSX,
} from 'solid-js';

import Badge from '../../../components/ui/Badge';
import Button from '../../../components/ui/Button';
import SegmentedControl from '../../../components/ui/SegmentedControl';
import type {
  HandInput,
  ScoreInterpretation,
  ScoreResult,
} from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';
import { localizeEngineError } from '../../../i18n/validation';
import { getSettingsStore } from '../../../store/settings';
import ApplyHandDialog from '../apply/ApplyHandDialog';
import { stashedRons } from '../apply/multi-ron';
import { isInputEmpty, remainingTiles } from '../input/hand-state';
import { visibleHandIssues, type HandIssue } from '../input/validate';
import { createAnnouncedText } from '../live-text';
import { copyText } from './copy-text';
import FuBreakdown from './FuBreakdown';
import HandDisplay from './HandDisplay';
import {
  dedupeInterpretations,
  interpretationChoice,
} from './interpretation-signature';
import ResultCard from './ResultCard';
import YakuList from './YakuList';

export interface ResultPanelProps {
  hand: HandInput;
  issues: readonly HandIssue[];
  result: ScoreResult;
}

/** Notice of the last recorded hand; a batch carries the winner count. */
interface ApplyNotice {
  batchCount?: number;
  sessionName: string;
}

type CopyStatus = 'copied' | 'failed';

/** Copy feedback clears after this long; it only confirms one click. */
const COPY_STATUS_MS = 4000;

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
  const [applyNotice, setApplyNotice] = createSignal<ApplyNotice>();
  const locale = (): 'ja' | 'zh' => settings.value().locale;
  let copyTimer: ReturnType<typeof setTimeout> | undefined;

  // Readings with the same displayed scoring outcome collapse to the first
  // (highest-ranked) one, so the selector, copy and apply share one list.
  const interpretations = createMemo<ScoreResult['interpretations']>(() =>
    dedupeInterpretations(props.result.interpretations),
  );
  // A stored choice must not carry over to different readings; the count alone
  // would keep the index when the readings change content.
  const choice = createMemo(() => interpretationChoice(interpretations()));
  createEffect((previous: string | undefined) => {
    const current = choice();
    if (previous !== undefined && previous !== current) {
      setSelected(0);
    }
    return current;
  });
  const activeIndex = (): number =>
    Math.min(selected(), Math.max(0, interpretations().length - 1));
  const active = createMemo(
    () => interpretations()[activeIndex()] ?? props.result.best,
  );
  const clearCopyTimer = (): void => {
    if (copyTimer !== undefined) {
      clearTimeout(copyTimer);
      copyTimer = undefined;
    }
  };
  onCleanup(clearCopyTimer);
  // Notices describe the previous hand, reading and language; a change drops
  // them instead of leaving stale text behind.
  createEffect(
    (
      previous:
        | undefined
        | {
            hand: HandInput;
            language: 'ja' | 'zh';
            reading: ScoreInterpretation | undefined;
          },
    ) => {
      const next = {
        hand: props.hand,
        language: locale(),
        reading: active(),
      };
      if (
        previous !== undefined &&
        (previous.hand !== next.hand ||
          previous.language !== next.language ||
          previous.reading !== next.reading)
      ) {
        clearCopyTimer();
        setCopyStatus(undefined);
        setApplyNotice(undefined);
      }
      return next;
    },
    undefined,
  );
  const showCopyStatus = (status: CopyStatus): void => {
    clearCopyTimer();
    setCopyStatus(status);
    copyTimer = setTimeout(() => {
      copyTimer = undefined;
      setCopyStatus(undefined);
    }, COPY_STATUS_MS);
  };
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
    return [...new Set([...reported, ...engine])];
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
      showCopyStatus('copied');
    } catch {
      showCopyStatus('failed');
    }
  };

  return (
    // The rail stays in document flow on desktop: no sticky positioning or
    // inner scroll, so the page scroll reaches the headline, actions and status.
    <section aria-label={t().resultRegion} class="min-w-0">
      <Show
        fallback={
          <div class="calc-card items-start">
            <h2 class="text-base font-bold">{t().resultTitle}</h2>
            <Show when={remainingTiles(props.hand) > 0}>
              <p class="text-sm text-[var(--text-muted)]">
                {t().resultEmptyHint}
              </p>
            </Show>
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
                hand={props.hand}
                interpretation={interpretation()}
              />
              <YakuList interpretation={interpretation()} />
              <FuBreakdown
                interpretation={interpretation()}
                winMethod={props.hand.winMethod}
              />

              <Show
                when={
                  applyNotice() !== undefined ||
                  copyStatus() !== undefined ||
                  stashedRons().length > 0
                }
              >
                <div class="flex flex-wrap gap-2" role="status">
                  <Show when={applyNotice()}>
                    {notice => (
                      <Badge tone="success">
                        {notice().batchCount === undefined
                          ? t().applyRecorded(notice().sessionName)
                          : t().applyRecordedBatch(
                              notice().sessionName,
                              notice().batchCount ?? 0,
                            )}
                      </Badge>
                    )}
                  </Show>
                  <Show when={stashedRons().length > 0}>
                    <Badge tone="accent">{t().applyStashBadge}</Badge>
                  </Show>
                  <Show when={copyStatus()}>
                    {status => (
                      <Badge
                        tone={status() === 'copied' ? 'success' : 'danger'}
                      >
                        {status() === 'copied'
                          ? t().resultCopied
                          : t().resultCopyFailed}
                      </Badge>
                    )}
                  </Show>
                </div>
              </Show>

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
                onRecorded={(sessionName, batchCount) => {
                  setApplyNotice({ batchCount, sessionName });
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
