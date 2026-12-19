import { For, type JSX } from 'solid-js';

import Button from '../../../components/ui/Button';
import Dialog from '../../../components/ui/Dialog';
import { useMessages } from '../../../i18n/use-messages';

export interface ShortcutHelpProps {
  onClose: () => void;
  open: boolean;
}

/** Keyboard shortcut sheet; only a desktop enhancement. */
function ShortcutHelp(props: ShortcutHelpProps): JSX.Element {
  const t = useMessages();
  const rows = (): readonly { description: string; keys: string }[] => [
    { description: t().keyboardAppend, keys: '1-9 + m/p/s/z' },
    { description: t().keyboardRed, keys: '0 + m/p/s' },
    { description: t().keyboardRemoveLast, keys: 'Backspace' },
    { description: t().keyboardClear, keys: 'Delete' },
    { description: t().keyboardUndo, keys: 'Ctrl + Z' },
    { description: t().keyboardRedo, keys: 'Ctrl + Shift + Z' },
    { description: t().keyboardFocus, keys: '← ↑ → ↓' },
    { description: t().keyboardHelp, keys: '? /' },
  ];
  return (
    <Dialog
      actions={
        <Button
          onClick={() => {
            props.onClose();
          }}
        >
          {t().close}
        </Button>
      }
      onClose={props.onClose}
      open={props.open}
      title={t().keyboardTitle}
    >
      <dl class="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
        <For each={rows()}>
          {row => (
            <>
              <dt>
                <kbd class="rounded-[var(--radius-sm)] bg-[var(--surface-sunken)] px-1.5 py-0.5 font-mono text-xs">
                  {row.keys}
                </kbd>
              </dt>
              <dd class="m-0 text-[var(--text-muted)]">{row.description}</dd>
            </>
          )}
        </For>
      </dl>
      <p class="m-0 mt-3 text-xs text-[var(--text-muted)]">
        {t().keyboardFootnote}
      </p>
    </Dialog>
  );
}

export default ShortcutHelp;
