/**
 * The Docs parameters of a story that shows an open floating part: a dialog, a menu, a popover.
 * The Docs page shows the story in a frame of its own, `height` px high. In the page itself, the
 * overlay of a dialog covers the page and locks its scroll, and a popover goes to the wrong place.
 *
 * Use it as `parameters: { docs: { story: ownFrame(480) } }`. Write `parameters` and `docs` as
 * object literals: Svelte CSF adds the description of the entry into them.
 */
export const ownFrame = (height: number) => ({ inline: false, height: `${height}px` });
