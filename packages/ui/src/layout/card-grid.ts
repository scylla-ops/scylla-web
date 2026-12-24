/**
 * A grid of cards. The columns come from the width of the grid, not of the window: the sidebar takes
 * a part of the window. A card has 280 px at least and a row has three cards at most.
 */
export const CARD_GRID_CLASS =
  'grid grid-cols-[repeat(auto-fill,minmax(max(min(100%,17.5rem),calc((100%-2rem)/3.01)),1fr))] gap-4';
