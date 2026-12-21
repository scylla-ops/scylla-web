/**
 * The classes of the zoom buttons of a Svelte Flow canvas (`Controls`). The panel does not clip:
 * a clip cuts the focus outline of a button at its edge. The first and the last button take the
 * inner radius of the panel, so their background stays in the rounded corners.
 */
export const FLOW_CONTROLS_CLASS =
  'rounded-[10px]! border! border-border! shadow-xs! [&>button:first-child]:rounded-t-[9px] [&>button:last-child]:rounded-b-[9px]';
