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
  let pressedOnBackdrop = false;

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

  /** True when the pointer sits on the backdrop, outside the dialog box. */
  const onBackdrop = (event: PointerEvent): boolean => {
    const box = element?.getBoundingClientRect();
    return (
      box !== undefined &&
      (event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom)
    );
  };

  return (
    <dialog
      aria-labelledby={titleId}
      class="ui-dialog"
      onCancel={event => {
        // Escape closes the element on its own; keep the signal in sync first.
        event.preventDefault();
        props.onClose();
      }}
      onClose={() => {
        if (props.open) {
          props.onClose();
        }
      }}
      onPointerDown={event => {
        pressedOnBackdrop = onBackdrop(event);
      }}
      onPointerUp={event => {
        // A selection drag between the dialog's children ends with a click
        // whose target is the dialog itself, and a press on the padding also
        // targets the dialog; only a press and release that both sit on the
        // backdrop counts as a backdrop click.
        if (pressedOnBackdrop && onBackdrop(event)) {
          props.onClose();
        }
        pressedOnBackdrop = false;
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
