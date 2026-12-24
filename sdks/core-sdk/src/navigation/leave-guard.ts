/**
 * A page that asks before the user leaves it. It gets `leave`, which goes on with the
 * navigation, and returns `true` when it holds the navigation: it calls `leave` later, or never.
 */
export type LeaveGuard = (leave: () => void) => boolean;

let guard: LeaveGuard | null = null;
let leaving = false;

/** A reload or a closed tab: the browser asks, with its own text. */
const warn = (event: BeforeUnloadEvent) => {
  event.preventDefault();
  // Chrome still needs it to show the prompt.
  event.returnValue = '';
};

const release = () => {
  guard = null;
  window.removeEventListener('beforeunload', warn);
};

/** One guard at a time: the page on the screen. Returns the function that removes it. */
export const guardLeave = (next: LeaveGuard): (() => void) => {
  guard = next;
  window.addEventListener('beforeunload', warn);
  return () => {
    if (guard === next) release();
  };
};

const pass = (leave: () => void) => {
  leaving = true;
  try {
    leave();
  } finally {
    leaving = false;
  }
};

/**
 * For the router, before a navigation of the user. `true`: the guard holds it, and calls `leave`
 * to go on. A navigation that `leave` starts is not held again.
 */
export const holdsLeave = (leave: () => void): boolean =>
  !!guard && !leaving && guard(() => pass(leave));

/**
 * For a full load of another page that the user asks for, for example the sign-out: `go` runs
 * after the answer to the page on the screen. The prompt of the browser does not ask again.
 */
export const leaveDocument = (go: () => void): void => {
  const run = () => {
    release();
    go();
  };
  if (!holdsLeave(run)) run();
};
