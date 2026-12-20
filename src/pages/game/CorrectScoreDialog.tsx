import {
  Show,
  createEffect,
  createMemo,
  createSignal,
  untrack,
  type JSX,
} from 'solid-js';

import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import { useMessages } from '../../i18n/use-messages';
import {
  correctionDelta,
  formatPoints,
  parseIntegerInput,
  signedPoints,
} from './deltas';
import { PointsField } from './Fields';

export interface CorrectScoreDialogProps {
  currentTotal: number;
  onClose: () => void;
  /** Returns an error message, or undefined when the store accepted the entry. */
  onSubmit: (newTotal: number) => string | undefined;
  playerName: string;
}

/** Direct total edit; the delta is logged as an `adjust` entry for auditing. */
function CorrectScoreDialog(props: CorrectScoreDialogProps): JSX.Element {
  const t = useMessages();
  const [newTotalText, setNewTotalText] = createSignal(
    untrack(() => String(props.currentTotal)),
  );
  const [error, setError] = createSignal('');

  const delta = createMemo<number | undefined>(() => {
    const parsed = parseIntegerInput(newTotalText());
    return parsed === undefined
      ? undefined
      : correctionDelta(props.currentTotal, parsed);
  });

  // A store rejection describes the input as it was submitted; any later
  // edit makes it stale.
  createEffect(() => {
    newTotalText();
    setError('');
  });

  const submit = () => {
    const newTotal = parseIntegerInput(newTotalText());
    if (newTotal === undefined) {
      setError(t().scoreIntegerRequired);
      return;
    }
    if (newTotal === props.currentTotal) {
      setError(t().scoreUnchanged);
      return;
    }
    const failure = props.onSubmit(newTotal);
    if (failure === undefined) {
      props.onClose();
    } else {
      setError(failure);
    }
  };

  return (
    <Dialog
      actions={
        <>
          <Button onClick={props.onClose} variant="ghost">
            {t().cancel}
          </Button>
          <Button type="submit">{t().save}</Button>
        </>
      }
      onClose={props.onClose}
      onSubmit={submit}
      open
      title={t().correctScoreTitle(props.playerName)}
    >
      <div class="game-form">
        <p class="game-form-hint">
          {t().correctScoreHint(formatPoints(props.currentTotal))}
        </p>
        <PointsField
          label={t().newTotalField}
          onChange={setNewTotalText}
          value={newTotalText()}
        />
        <p class="game-form-hint">
          {delta() === undefined || delta() === 0
            ? t().correctPreviewHint
            : t().correctAdjustHint(signedPoints(delta() ?? 0))}
        </p>
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default CorrectScoreDialog;
