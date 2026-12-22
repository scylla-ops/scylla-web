import type { Attachment } from 'svelte/attachments';

/** A key typed in a field, a list or an editor stays there. */
const typesText = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/** A key in a layer over the page (a dialog, a menu, a list of options) is for that layer. */
const inLayer = (target: EventTarget | null): boolean =>
  target instanceof Element &&
  target.closest('[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]') !== null;

/**
 * "/" from the page puts the focus in the input of the element. A key with Ctrl, Meta or Alt, a
 * key that a part already took, and a key in a field or a layer do not.
 */
export const focusOnSlash: Attachment<HTMLElement> = element => {
  const onkeydown = (event: KeyboardEvent) => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.defaultPrevented || typesText(event.target) || inLayer(event.target)) return;
    const input = element.querySelector('input');
    if (!input) return;
    event.preventDefault();
    input.focus();
  };
  window.addEventListener('keydown', onkeydown);
  return () => window.removeEventListener('keydown', onkeydown);
};
