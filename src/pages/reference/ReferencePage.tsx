/** Reference page shell: the panel sub-nav and the four data panels. */
import { createMemo, createSignal, For, type JSX } from 'solid-js';

import { cx } from '../../components/ui/cx';
import type { SegmentedOption } from '../../components/ui/SegmentedControl';
import { useMessages } from '../../i18n/use-messages';
import FuPanel from './FuPanel';
import SanmaPanel from './SanmaPanel';
import ScorePanel from './ScorePanel';
import YakuPanel from './YakuPanel';

import './reference.css';

const WIDE_SCREEN = '(width >= 48rem)';

type PanelId = 'fu' | 'sanma' | 'score' | 'yaku';

/**
 * Below the wide-screen mark only the active panel renders; `ref-panel` stays
 * as the print-sheet hook.
 */
function panelClass(active: boolean): string {
  return cx(
    'ref-panel scroll-mt-[72px] md:block min-[720px]:scroll-mt-[calc(var(--header-h)+72px)]',
    active ? 'block' : 'hidden',
  );
}

function ReferencePage(): JSX.Element {
  const t = useMessages();
  const [panel, setPanel] = createSignal<PanelId>('score');

  const panels = createMemo<readonly SegmentedOption<PanelId>[]>(() => [
    { label: t().refPanelScore, value: 'score' },
    { label: t().refPanelFu, value: 'fu' },
    { label: t().refPanelYaku, value: 'yaku' },
    { label: t().refPanelSanma, value: 'sanma' },
  ]);

  const selectPanel = (id: PanelId) => {
    setPanel(id);
    // Wide screens render every panel, so the same control scrolls to it instead.
    if (window.matchMedia(WIDE_SCREEN).matches) {
      document.getElementById(`reference-${id}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }
  };

  return (
    <div class="ref-page mx-auto w-full max-w-5xl px-3 pb-16">
      <nav
        aria-label={t().refSubnavAria}
        class="ref-subnav sticky top-0 z-4 flex [scrollbar-width:none] gap-1 overflow-x-auto border-b border-[var(--border)] bg-[var(--surface-raised)] py-2 min-[720px]:top-[var(--header-h)]"
      >
        <For each={panels()}>
          {item => (
            <button
              aria-pressed={panel() === item.value}
              class={cx(
                'min-h-[var(--touch-target)] shrink-0 rounded-[var(--radius-md)] border px-3.5 text-sm transition-[background-color,color] duration-120',
                panel() === item.value
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-semibold text-[var(--accent)]'
                  : 'border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:bg-[var(--surface-sunken)] hover:text-[var(--text)]',
              )}
              onClick={() => {
                selectPanel(item.value);
              }}
              type="button"
            >
              {item.label}
            </button>
          )}
        </For>
      </nav>

      <ScorePanel class={panelClass(panel() === 'score')} />
      <FuPanel class={panelClass(panel() === 'fu')} />
      <YakuPanel class={panelClass(panel() === 'yaku')} />
      <SanmaPanel class={panelClass(panel() === 'sanma')} />
    </div>
  );
}

export default ReferencePage;
