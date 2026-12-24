const DIALOG = '[role="dialog"], [role="alertdialog"]';
/** The longest time between the two clicks of a double click, as Windows and macOS set it. */
const DOUBLE_CLICK_MS = 500;
/** A hand moves a little between the two clicks. */
const SAME_POINT_PX = 4;
const PRESSES = ['pointerdown', 'mousedown', 'click', 'dblclick'] as const;

interface DialogClick {
  dialog: Element;
  time: number;
  x: number;
  y: number;
}

/**
 * On the document, one time for the application: the second click of a double click in a dialog
 * does nothing on what is behind it. "Cancel" closes the dialog at the first click, and a dialog
 * that closes takes no click: the second one would open the row, or press the button, that is under
 * the pointer.
 *
 * After a click in a dialog, a press at the same point and out of that dialog is stopped for a
 * moment. The first click is not touched, nor a press at another point.
 */
export const ignoreSecondClick = (root: Document): (() => void) => {
  let last: DialogClick | null = null;
  /** The press that starts now is a second click: its `click` stops too, also when it ends late. */
  let stopping = false;

  const isSecond = (event: MouseEvent, target: Element): boolean =>
    last !== null &&
    event.timeStamp - last.time < DOUBLE_CLICK_MS &&
    Math.abs(event.clientX - last.x) <= SAME_POINT_PX &&
    Math.abs(event.clientY - last.y) <= SAME_POINT_PX &&
    !last.dialog.contains(target);

  const onPress = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    if (event.type === 'pointerdown') stopping = isSecond(event, event.target);
    // A click of the keyboard or of a script has no `detail`: it is not the end of this press.
    const endsStopped = stopping && (event.type !== 'click' || event.detail > 0);
    if (endsStopped || isSecond(event, event.target)) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    // A click of the keyboard has no `detail`, and no point.
    if (event.type !== 'click' || event.detail === 0) return;
    const dialog = event.target.closest(DIALOG);
    last = dialog && { dialog, time: event.timeStamp, x: event.clientX, y: event.clientY };
  };

  // On the window: before the listeners of the document.
  const view = root.defaultView ?? window;
  PRESSES.forEach(type => view.addEventListener(type, onPress, true));
  return () => PRESSES.forEach(type => view.removeEventListener(type, onPress, true));
};
