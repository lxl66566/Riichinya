import { Show, createSignal, type JSX } from 'solid-js';

import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import { TextField } from './Fields';

export interface RenameDialogProps {
  /** Current name; the field starts here so a typo fix stays cheap. */
  initialName: string;
  /** Accessible label of the text field, e.g. 对局名称. */
  label: string;
  onClose: () => void;
  /** Returns an error message, or undefined when the store accepted the name. */
  onRename: (name: string) => string | undefined;
  title: string;
}

/** Renames a session or one of its players. */
function RenameDialog(props: RenameDialogProps): JSX.Element {
  const [name, setName] = createSignal(props.initialName);
  const [error, setError] = createSignal('');

  const submit = () => {
    const next = name().trim();
    if (next === '') {
      setError(`请填写${props.label}`);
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
      title={props.title}
    >
      <div class="game-form">
        <TextField label={props.label} onChange={setName} value={name()} />
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default RenameDialog;
