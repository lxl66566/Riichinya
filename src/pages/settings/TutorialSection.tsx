import { For, createSignal, type JSX } from 'solid-js';

import { cx } from '../../components/ui/cx';
import { useMessages } from '../../i18n/use-messages';
import { TUTORIAL_STEPS, type TutorialStepId } from './tutorial';

/**
 * Step viewer of the usage tutorial. Phones show the picture above wrapped
 * step chips; from 720px the chips become a vertical list beside the picture.
 */
function TutorialSection(): JSX.Element {
  const t = useMessages();
  const [activeId, setActiveId] = createSignal<TutorialStepId>(
    TUTORIAL_STEPS[0].id,
  );
  const activeIndex = (): number => {
    const index = TUTORIAL_STEPS.findIndex(step => step.id === activeId());
    return index < 0 ? 0 : index;
  };
  const activeStep = () => TUTORIAL_STEPS[activeIndex()] ?? TUTORIAL_STEPS[0];

  return (
    <section
      aria-label={t().tutorialTitle}
      class="flex flex-col gap-3 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-4"
    >
      <div class="flex items-center justify-between gap-2">
        <h2 class="text-[15px] font-bold">{t().tutorialTitle}</h2>
        <span class="rounded-[var(--radius-pill)] bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)] tabular-nums">
          {t().tutorialProgress(activeIndex() + 1, TUTORIAL_STEPS.length)}
        </span>
      </div>

      <div class="grid gap-4 min-[720px]:grid-cols-[300px_minmax(0,1fr)] min-[720px]:items-start">
        <figure class="order-2 m-0 flex min-w-0 flex-col gap-2 min-[720px]:order-1">
          <img
            alt={`${activeStep().title}：${activeStep().summary}`}
            class="block w-full rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-sunken)] shadow-[var(--shadow-sm)]"
            decoding="async"
            height="2532"
            src={activeStep().image}
            width="1170"
          />
        </figure>

        <div class="order-1 flex min-w-0 flex-col gap-3 min-[720px]:order-2">
          <div
            aria-label={t().tutorialTitle}
            class="flex flex-wrap gap-1.5 min-[720px]:hidden"
            role="group"
          >
            <For each={TUTORIAL_STEPS}>
              {(step, index) => (
                <button
                  aria-label={`${String(index() + 1)} ${step.title}`}
                  aria-pressed={step.id === activeId()}
                  class={cx(
                    'inline-flex min-h-[var(--touch-target)] items-center gap-1.5 rounded-[var(--radius-pill)] border px-3 text-xs font-semibold transition-[background-color,border-color,color] duration-120',
                    step.id === activeId()
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text-muted)]',
                  )}
                  onClick={() => {
                    setActiveId(step.id);
                  }}
                  type="button"
                >
                  <span class="tabular-nums opacity-70">{index() + 1}</span>
                  {step.title}
                </button>
              )}
            </For>
          </div>

          <ol class="m-0 hidden list-none flex-col gap-2 p-0 min-[720px]:flex">
            <For each={TUTORIAL_STEPS}>
              {(step, index) => (
                <li>
                  <button
                    aria-label={`${String(index() + 1)} ${step.title}`}
                    aria-pressed={step.id === activeId()}
                    class={cx(
                      'flex w-full items-start gap-3 rounded-[var(--radius-md)] border px-3 py-2.5 text-left transition-[background-color,border-color] duration-120',
                      step.id === activeId()
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]',
                    )}
                    onClick={() => {
                      setActiveId(step.id);
                    }}
                    type="button"
                  >
                    <span
                      class={cx(
                        'flex h-6 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-xs font-bold tabular-nums',
                        step.id === activeId()
                          ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                          : 'bg-[var(--surface-sunken)] text-[var(--text-muted)]',
                      )}
                    >
                      {index() + 1}
                    </span>
                    <span class="flex min-w-0 flex-col gap-0.5">
                      <span class="text-sm font-semibold">{step.title}</span>
                      <span class="text-xs wrap-anywhere text-[var(--text-muted)]">
                        {step.summary}
                      </span>
                    </span>
                  </button>
                </li>
              )}
            </For>
          </ol>

          <div class="flex flex-col gap-1 min-[720px]:hidden">
            <p class="m-0 text-sm font-semibold">{activeStep().title}</p>
            <p class="m-0 text-xs wrap-anywhere text-[var(--text-muted)]">
              {activeStep().summary}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default TutorialSection;
