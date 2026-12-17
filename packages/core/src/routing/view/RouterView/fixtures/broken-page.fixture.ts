let renders = 0;
let loads = 0;

/** A test calls it first: the next render of `TestBrokenPage` fails, the one after shows it. */
export const breakOnce = (): void => {
  renders = 0;
};

export const failsThisRender = (): boolean => renders++ === 0;

let failures = 0;
let gate: Promise<void> | undefined;

/** A test calls it first: the next `count` loads of the stale page reject, the one after resolves. */
export const breakLoads = (count: number): void => {
  loads = 0;
  failures = count;
  gate = undefined;
};

/** A test calls it first: the next load of the stale page rejects, the one after resolves. */
export const breakLoadOnce = (): void => breakLoads(1);

export const failsThisLoad = (): boolean => loads++ < failures;

/** The next loads wait until the test calls the function that it returns. */
export const holdLoads = (): (() => void) => {
  let open = (): void => undefined;
  gate = new Promise(resolve => (open = resolve));
  return () => {
    gate = undefined;
    open();
  };
};

/** Resolves when the loads are not held. */
export const loadGate = (): Promise<void> => gate ?? Promise.resolve();
