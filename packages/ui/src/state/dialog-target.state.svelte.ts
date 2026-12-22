/** The item of a list that a dialog is about: `open(item)` opens the dialog, `close()` closes it. */
export interface DialogTarget<T> {
  /** The item while the dialog is open, else `null`: for `open` and for the action. */
  readonly current: T | null;
  /** The last item. It stays while the dialog closes: for the texts and the content. */
  readonly shown: T | null;
  open: (item: T) => void;
  close: () => void;
}

/**
 * A dialog stays on the page while its exit animation runs. If its item goes at the close, its
 * title loses the name and its content goes away in that time.
 */
export const createDialogTarget = <T>(): DialogTarget<T> => {
  let shown = $state.raw<T | null>(null);
  let isOpen = $state(false);

  return {
    get current() {
      return isOpen ? shown : null;
    },
    get shown() {
      return shown;
    },
    open(item) {
      shown = item;
      isOpen = true;
    },
    close() {
      isOpen = false;
    },
  };
};
