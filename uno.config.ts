import { presetWind4, type Theme } from '@unocss/preset-wind4';
import { presetIcons } from 'unocss';
import { defineConfig, type UserConfig } from 'unocss';

/**
 * Repeated page patterns as utility compositions. Shortcut names stay semantic
 * so JSX reads like a stylesheet while the rules live in uno; single-use layout
 * stays inline in the JSX class attributes instead.
 */
const shortcuts: Record<string, string> = {
  /* calculator */
  'calc-card':
    'flex flex-col gap-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-4 shadow-[var(--shadow-sm)]',
  'calc-fu-table':
    'mt-2 w-full border-collapse text-[13px] tabular-nums [&_td]:border-b [&_td]:border-[var(--surface-sunken)] [&_td]:px-2 [&_td]:py-[5px] [&_td:last-child]:text-right [&_tfoot_td]:border-b-0 [&_tfoot_td]:pt-2 [&_tfoot_td]:font-bold [&_tfoot_th]:border-b-0 [&_tfoot_th]:pt-2 [&_tfoot_th]:font-bold [&_th]:border-b [&_th]:border-[var(--surface-sunken)] [&_th]:px-2 [&_th]:py-[5px] [&_th]:text-left [&_th:last-child]:text-right [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:text-[var(--text-muted)]',
  'calc-section':
    'flex flex-col gap-2 border-t border-[var(--surface-sunken)] pt-3',
  'calc-section-head':
    'flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5',
  'calc-section-hint': 'text-xs text-[var(--text-muted)] tabular-nums',
  'calc-section-title': 'text-sm font-bold',
  /* Floating actions under the picked tiles. */
  'calc-selection':
    'absolute z-5 flex flex-wrap items-center gap-1 w-max max-w-[min(560px,100%)] rounded-[var(--radius-md)] border border-[var(--accent)] bg-[var(--surface-raised)] p-2 shadow-[var(--shadow-md)]',
  /* Invisible pseudo-element that grows the pointer area to --touch-target. */
  'calc-target':
    "relative after:absolute after:top-1/2 after:left-1/2 after:h-[var(--touch-target)] after:w-[var(--touch-target)] after:-translate-x-1/2 after:-translate-y-1/2 after:content-['']",
  /* Keeps the two-row shape of a full hand so appends never shift the page. */
  'calc-tray':
    'flex flex-wrap content-start items-end gap-1.5 min-h-[calc(var(--tile-h-sm)*2+22px)] rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-sunken)] p-1.5 touch-none',
  /* game */
  'game-actions': 'flex flex-wrap gap-2',
  /* Chip tones replace the tone-dependent background, so no class overrides another. */
  'game-chip':
    'inline-flex items-baseline gap-1 rounded-[var(--radius-pill)] px-2 py-[3px] text-xs tabular-nums',
  'game-chip--negative': 'bg-[var(--danger-soft)] text-[var(--danger)]',
  'game-chip--neutral': 'bg-[var(--surface-sunken)] text-[var(--text-muted)]',
  'game-chip--positive': 'bg-[var(--success-soft)] text-[var(--success)]',
  'game-field': 'flex flex-col gap-1.5 min-w-0',
  'game-field-label':
    'flex items-center gap-1 text-[13px] text-[var(--text-muted)]',
  'game-field-row': 'grid grid-cols-2 gap-x-3 gap-y-2',
  'game-form': 'flex flex-col gap-3.5 max-h-[62dvh] overflow-y-auto',
  'game-form-error': 'text-[13px] text-[var(--danger)]',
  'game-form-hint': 'text-xs text-[var(--text-muted)]',
  'game-row--first': '[&>td]:bg-[var(--accent-soft)]',
  'game-row--last': '[&>td]:text-[var(--text-muted)]',
  'game-section': 'flex flex-col gap-2.5',
  'game-section-head':
    'flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5',
  'game-section-hint': 'text-xs text-[var(--text-muted)] tabular-nums',
  'game-section-title': 'text-base font-bold whitespace-nowrap',
  'ref-cell': 'font-semibold',
  /* reference */
  'ref-table':
    'w-full border-collapse text-center text-xs tabular-nums text-[var(--text)] min-[640px]:text-sm [&_td]:border [&_td]:border-[var(--border)] [&_td]:px-0.5 [&_td]:py-1 [&_th]:border [&_th]:border-[var(--border)] [&_th]:px-0.5 [&_th]:py-1 [&_thead_th]:bg-[var(--surface-sunken)] [&_thead_th]:font-semibold',
  /* ui */
  /* Single-line field; parents stretch it, so no width utility here. */
  'ui-field':
    'box-border h-[var(--field-h)] rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5',
  /* The marker glyph stays small; a pseudo-element grows the pointer area. */
  'ui-hint-marker':
    "relative inline-flex size-[15px] shrink-0 cursor-help items-center justify-center rounded-full border border-[var(--border-strong)] bg-transparent p-0 text-[10px] leading-none text-[var(--text-muted)] after:absolute after:top-1/2 after:left-1/2 after:h-[var(--touch-target)] after:w-[var(--touch-target)] after:-translate-x-1/2 after:-translate-y-1/2 after:content-['']",
  'ui-hint-panel':
    'pointer-events-none fixed z-50 w-max max-w-[16rem] rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--surface-raised)] px-2 py-1.5 text-left text-xs shadow-[var(--shadow-md)]',
};

const config: UserConfig<Theme> = defineConfig({
  preflights: [
    {
      getCSS: () => `
/* Enabled buttons point; disabled states override this per component. */
button:enabled {
  cursor: pointer;
}

/* Thin scrollbars everywhere, painted from the border token. Components that
   hide a scrollbar keep their own scrollbar-width: none rule. */
*,
::backdrop {
  scrollbar-width: thin;
  scrollbar-color: var(--border) transparent;
}

::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

::-webkit-scrollbar-thumb {
  background: var(--border);
}

::-webkit-scrollbar-track {
  background: transparent;
}
`,
    },
  ],
  presets: [presetWind4(), presetIcons()],
  shortcuts,
});

export default config;
