import { holdsLeave } from './leave-guard.ts';
import { currentPathname, currentSearch, navigateTo } from './navigator.ts';

/** `?add` and `?newGroup`: a request with no value. It is added to the query of the open page. */
const isRequest = (params: URLSearchParams) =>
  params.size > 0 && [...params.values()].every(value => value === '');

/**
 * Opens a form from a "+" or a command. On another page, a plain navigation. On the open page, the
 * router asks no leave guard and would add an entry to the history that "Back" cannot use: here the
 * page is asked first, because a form can replace its draft, and the entry stays the same.
 */
export const openFormAt = (href: string): void => {
  const { pathname, search } = new URL(href, window.location.origin);
  if (pathname !== currentPathname()) {
    navigateTo(href);
    return;
  }
  const asked = new URLSearchParams(search);
  const query = isRequest(asked) ? new URLSearchParams(currentSearch()) : asked;
  if (query !== asked) for (const name of asked.keys()) query.set(name, '');
  const next = query.size > 0 ? `?${query}` : '';
  // The form is on the screen already.
  if (next === currentSearch()) return;
  const go = () => navigateTo(`${pathname}${next}`, { replace: true });
  if (!holdsLeave(go)) go();
};
