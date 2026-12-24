/**
 * Gives the height of the sticky row to the form around it, as `--form-actions-height`: a field that
 * takes the focus stops above the row with a scroll margin of this height.
 */
export const shareRowHeight = (row: HTMLElement): (() => void) => {
  const form = row.parentElement;
  const share = () => form?.style.setProperty('--form-actions-height', `${row.offsetHeight}px`);
  const observer = new ResizeObserver(share);
  observer.observe(row);
  share();
  return () => {
    observer.disconnect();
    form?.style.removeProperty('--form-actions-height');
  };
};
