import type { Attachment } from 'svelte/attachments';

/** Sets `data-cut` on a list while its box is lower than its content, for a fade at its end. */
export const markCut: Attachment<HTMLElement> = node => {
  const update = () => node.toggleAttribute('data-cut', node.scrollHeight - node.clientHeight > 1);
  const observer = new ResizeObserver(update);
  observer.observe(node);
  update();

  return () => observer.disconnect();
};
