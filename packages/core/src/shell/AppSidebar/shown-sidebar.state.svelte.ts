import type { ShownSidebar } from '../TopBar/breadcrumbs.ts';

/** What the double sidebar shows, for the crumbs of the top bar of the same frame. */
export interface ShownSidebarHolder {
  /** The double sidebar gives a getter over its state. Returns the detach. */
  show: (shown: () => ShownSidebar) => () => void;
  /** Reactive. `undefined`: no double sidebar is mounted (the sheet of a phone). */
  readonly current: ShownSidebar | undefined;
}

/** One holder for each frame: the frame gives it to its sidebar and to its top bar. */
export const createShownSidebar = (): ShownSidebarHolder => {
  let shown = $state.raw<(() => ShownSidebar) | null>(null);

  return {
    show: getter => {
      shown = getter;
      return () => {
        if (shown === getter) shown = null;
      };
    },
    get current() {
      return shown?.();
    },
  };
};
