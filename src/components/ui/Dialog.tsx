import { createEffect, createUniqueId, type JSX } from 'solid-js';

export interface DialogProps {
  /** Rendered in the footer, right aligned; usually buttons. */
  actions?: JSX.Element;
  children?: JSX.Element;
  onClose: () => void;
  open: boolean;
  title: string;
}

/**
 * Modal dialog on top of the native `<dialog>` element: focus containment,
 * Escape handling and the backdrop come from the platform.
 */
function Dialog(props: DialogProps): JSX.Element {
  const titleId = createUniqueId();
  let element: HTMLDialogElement | undefined;

  createEffect(() => {
    const dialog = element;
    if (!dialog) {
      return;
    }
    if (props.open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  });

  return (
    <dialog
      aria-labelledby={titleId}
      class="ui-dialog"
      onCancel={event => {
        // Escape closes the element on its own; keep the signal in sync first.
        event.preventDefault();
        props.onClose();
      }}
      onClick={event => {
        // A backdrop click targets the dialog element instead of its content.
        if (event.target === element) {
          props.onClose();
        }
      }}
      onClose={() => {
        if (props.open) {
          props.onClose();
        }
      }}
      ref={node => {
        element = node;
      }}
    >
      <h2 class="ui-dialog-title" id={titleId}>
        {props.title}
      </h2>
      {props.children}
      {props.actions ? (
        <footer class="ui-dialog-actions">{props.actions}</footer>
      ) : undefined}
    </dialog>
  );
}

export default Dialog;
