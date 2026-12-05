import { Show, createMemo, createSignal, untrack, type JSX } from 'solid-js';

import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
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

  const submit = () => {
    const newTotal = parseIntegerInput(newTotalText());
    if (newTotal === undefined) {
      setError('分数必须是整数');
      return;
    }
    if (newTotal === props.currentTotal) {
      setError('分数没有变化');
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
            取消
          </Button>
          <Button onClick={submit}>保存</Button>
        </>
      }
      onClose={props.onClose}
      open
      title={`修正 ${props.playerName} 的分数`}
    >
      <div class="game-form">
        <p class="game-form-hint">
          当前 {formatPoints(props.currentTotal)}{' '}
          点，修改后会以「修正」记录写入流水。
        </p>
        <PointsField
          label="新的总分数"
          onChange={setNewTotalText}
          value={newTotalText()}
        />
        <p class="game-form-hint">
          {delta() === undefined || delta() === 0
            ? '分数变化将显示在这里。'
            : `调整 ${signedPoints(delta() ?? 0)} 点。`}
        </p>
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default CorrectScoreDialog;
