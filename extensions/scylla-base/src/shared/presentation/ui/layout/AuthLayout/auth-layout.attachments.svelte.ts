import type { Attachment } from 'svelte/attachments';

/**
 * Keeps the top of a centered column where it is, from the moment `held` gives true: a part that
 * opens in the column then moves only what is under it. A new width of the window centers the
 * column again, then keeps this new place.
 */
export const holdColumnTop =
  (held: () => boolean): Attachment<HTMLElement> =>
  column => {
    const hold = () => {
      // The logo has two images, one for each theme: only one has a box.
      const first = [...column.children].find(child => child.getBoundingClientRect().height > 0);
      if (!first) return;
      const top = first.getBoundingClientRect().top - column.getBoundingClientRect().top;
      column.style.paddingTop = `${top}px`;
      column.style.justifyContent = 'flex-start';
    };
    const release = () => {
      column.style.removeProperty('padding-top');
      column.style.removeProperty('justify-content');
    };

    $effect(() => {
      if (!held()) return;
      let width = window.innerWidth;
      const resized = () => {
        // The height alone: the bars of a phone, or its keyboard.
        if (window.innerWidth === width) return;
        width = window.innerWidth;
        release();
        hold();
      };
      hold();
      window.addEventListener('resize', resized);
      return () => {
        window.removeEventListener('resize', resized);
        release();
      };
    });
  };
