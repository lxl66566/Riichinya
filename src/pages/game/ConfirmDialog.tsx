import { Show, createSignal, type JSX } from 'solid-js';

import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';

export interface ConfirmDialogProps {
  body: string;
  confirmLabel: string;
  onClose: () => void;
  /** Returns an error message, or undefined after the action succeeded. */
  onConfirm: () => string | undefined;
  title: string;
}

/** Destructive confirmation; the action itself decides whether to report back. */
function ConfirmDialog(props: ConfirmDialogProps): JSX.Element {
  const [error, setError] = createSignal('');

  const confirm = () => {
    const failure = props.onConfirm();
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
          <Button onClick={confirm} variant="danger">
            {props.confirmLabel}
          </Button>
        </>
      }
      onClose={props.onClose}
      open
      title={props.title}
    >
      <div class="game-form">
        <p class="game-empty-body">{props.body}</p>
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default ConfirmDialog;
