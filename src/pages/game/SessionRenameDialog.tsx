import { Show, createSignal, untrack, type JSX } from 'solid-js';

import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import type { Session } from '../../store/sessions';
import { TextField } from './Fields';

export interface SessionRenameDialogProps {
  onClose: () => void;
  /** Returns an error message, or undefined when the store accepted the name. */
  onRename: (name: string) => string | undefined;
  session: Session;
}

function SessionRenameDialog(props: SessionRenameDialogProps): JSX.Element {
  const [name, setName] = createSignal(untrack(() => props.session.name));
  const [error, setError] = createSignal('');

  const submit = () => {
    const next = name().trim();
    if (next === '') {
      setError('请填写对局名称');
      return;
    }
    const failure = props.onRename(next);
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
      title="重命名对局"
    >
      <div class="game-form">
        <TextField label="对局名称" onChange={setName} value={name()} />
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default SessionRenameDialog;
