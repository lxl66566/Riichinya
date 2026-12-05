import type { JSX } from 'solid-js';

import Button from '../../../components/ui/Button';
import type { RuleKind } from '../../../core/types';
import { useMessages } from '../../../i18n/use-messages';

export interface RuleSwitchConfirmProps {
  onCancel: () => void;
  onConfirm: () => void;
  rule: RuleKind;
}

/** Asks before a switch discards the tiles the entered hand may not use. */
function RuleSwitchConfirm(props: RuleSwitchConfirmProps): JSX.Element {
  const t = useMessages();
  return (
    <div
      aria-label={t().ruleSwitchConfirm}
      class="flex flex-wrap items-center gap-2 rounded-[var(--radius-md)] border border-[var(--danger)] bg-[var(--danger-soft)] p-2"
      role="group"
    >
      <span class="text-xs text-[var(--danger)]">
        {t().ruleSwitchBody(t().ruleName(props.rule))}
      </span>
      <div class="ml-auto flex gap-1">
        <Button onClick={props.onConfirm} size="sm" variant="danger">
          {t().ruleSwitchConfirm}
        </Button>
        <Button onClick={props.onCancel} size="sm" variant="ghost">
          {t().ruleSwitchCancel}
        </Button>
      </div>
    </div>
  );
}

export default RuleSwitchConfirm;
