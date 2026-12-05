import { For, type JSX } from 'solid-js';

import Button from '../../../components/ui/Button';
import Dialog from '../../../components/ui/Dialog';

export interface ShortcutHelpProps {
  onClose: () => void;
  open: boolean;
}

interface ShortcutRow {
  description: string;
  keys: string;
}

const SHORTCUTS: readonly ShortcutRow[] = [
  { description: '按序追加牌，如 123m', keys: '1-9 + m/p/s/z' },
  { description: '追加赤五', keys: '0 + m/p/s' },
  { description: '删除最后一张牌', keys: 'Backspace' },
  { description: '清空手牌与副露', keys: 'Delete' },
  { description: '在牌选择器间移动焦点', keys: '← ↑ → ↓' },
  { description: '打开/关闭本帮助', keys: '? 或 /' },
];

/** Keyboard shortcut sheet; only a desktop enhancement. */
function ShortcutHelp(props: ShortcutHelpProps): JSX.Element {
  return (
    <Dialog
      actions={
        <Button
          onClick={() => {
            props.onClose();
          }}
        >
          关闭
        </Button>
      }
      onClose={props.onClose}
      open={props.open}
      title="键盘快捷键"
    >
      <dl class="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
        <For each={SHORTCUTS}>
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
        对话框或输入框获得焦点时不拦截按键；移动端不需要键盘。
      </p>
    </Dialog>
  );
}

export default ShortcutHelp;
