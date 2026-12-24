import { vi } from 'vitest';
import { SvelteMap } from 'svelte/reactivity';
import { setAppNavigator, type RouteShare, type TrailCrumb } from '@scylla/core-sdk';

/**
 * A fake navigator, installed in place of the router. `navigate(to)` without
 * options records an explicit `undefined`. The query string follows a write, the
 * pathname does not: a path navigation unmounts the caller in the app.
 */
export const installTestNavigator = (
  options: {
    /** A getter: a test can change the page (read it from a `SvelteMap` to make it reactive). */
    pathname?: string | (() => string);
    search?: string;
    params?: Record<string, string>;
    /** The `share` of the current page. */
    share?: RouteShare;
    /** The crumbs of the route of the current page. None by default. */
    trail?: TrailCrumb[];
  } = {},
) => {
  const { pathname: page = '/' } = options;
  const pathname = typeof page === 'function' ? page : () => page;
  // Reactive, as in the app.
  const url = new SvelteMap([['search', options.search ?? '']]);

  const navigate = vi.fn((to: string) => {
    const index = to.indexOf('?');
    url.set('search', index === -1 ? '' : to.slice(index));
  });
  const back = vi.fn();
  const pages = new Set<string>();

  setAppNavigator({
    navigate,
    back,
    pathname,
    search: () => url.get('search') ?? '',
    params: () => options.params ?? {},
    trail: () => options.trail ?? [],
    hasPage: pathname => pages.has(pathname),
    share: () => options.share,
  });

  return {
    navigate,
    back,
    /** The pathnames that have a page. */
    pages,
    restore: () => setAppNavigator(null),
  };
};
