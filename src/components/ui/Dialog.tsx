import { createEffect, createUniqueId, onCleanup, type JSX } from 'solid-js';

export interface DialogProps {
  /** Rendered in the footer, right aligned; usually buttons. */
  actions?: JSX.Element;
  children?: JSX.Element;
  onClose: () => void;
  /**
   * Enables Enter submission from any field. The body and actions render
   * inside a form; the primary action opts in with `type="submit"`.
   */
  onSubmit?: () => void;
  open: boolean;
  title: string;
}

/** Open dialogs sharing the page scroll lock. */
let openDialogs = 0;
let savedOverflow = '';
let savedPaddingRight = '';

/**
 * Modal dialog on top of the native `<dialog>` element: focus containment,
 * Escape handling and the backdrop come from the platform.
 */
function Dialog(props: DialogProps): JSX.Element {
  const titleId = createUniqueId();
  let element: HTMLDialogElement | undefined;
  let pressedOnBackdrop = false;
  let locked = false;

  const setLocked = (next: boolean): void => {
    if (next === locked) {
      return;
    }
    locked = next;
    if (next) {
      lockPageScroll();
    } else {
      unlockPageScroll();
    }
  };

  createEffect(() => {
    const dialog = element;
    if (!dialog) {
      return;
    }
    if (props.open) {
      if (!dialog.open) {
        dialog.showModal();
      }
      setLocked(true);
    } else {
      if (dialog.open) {
        dialog.close();
      }
      setLocked(false);
    }
  });
  onCleanup(() => {
    setLocked(false);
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
      <form
        class="m-0"
        noValidate
        onSubmit={event => {
          event.preventDefault();
          props.onSubmit?.();
        }}
      >
        {props.children}
        {props.actions ? (
          <footer class="ui-dialog-actions">{props.actions}</footer>
        ) : undefined}
      </form>
    </dialog>
  );
}

/**
 * Locks the page behind the modal backdrop: hiding the root overflow stops it
 * from scrolling, including on touch engines that ignore the top layer, and
 * padding the body keeps the layout from shifting when the scrollbar goes
 * away.
 */
function lockPageScroll(): void {
  if (openDialogs === 0) {
    const root = document.documentElement;
    const scrollbar = window.innerWidth - root.clientWidth;
    savedOverflow = root.style.overflow;
    savedPaddingRight = document.body.style.paddingRight;
    root.style.overflow = 'hidden';
    if (scrollbar > 0) {
      const padding =
        Number.parseFloat(getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${String(padding + scrollbar)}px`;
    }
  }
  openDialogs += 1;
}

function unlockPageScroll(): void {
  openDialogs = Math.max(0, openDialogs - 1);
  if (openDialogs === 0) {
    document.documentElement.style.overflow = savedOverflow;
    document.body.style.paddingRight = savedPaddingRight;
  }
}

export default Dialog;
