import { signUpSourceOf, withoutSignUpSource, withSignUpSource } from './sign-up-source.mapper.ts';

const ORIGIN = 'http://scylla.invalid';
const LOGIN = '/login';
const HOME = '/';

const isUnsafeCharacter = (character: string): boolean => {
  const code = character.charCodeAt(0);
  return code < 0x20 || code === 0x7f || character === '\\';
};

/**
 * A path of this app, with its query and its fragment, or `null`. Refuses each value that can
 * leave the origin: `//host`, `/\host`, a scheme (`https:`, `javascript:`), a control character.
 */
export const safeReturnPath = (raw: string | null | undefined): string | null => {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return null;
  if ([...raw].some(isUnsafeCharacter)) return null;

  let url: URL;
  try {
    url = new URL(raw, ORIGIN);
  } catch {
    return null;
  }
  if (url.origin !== ORIGIN) return null;

  const path = url.pathname + url.search + url.hash;
  return path.startsWith('//') ? null : path;
};

/**
 * The sign-in page, which goes to `returnTo` after the sign-in. The return path is in the
 * fragment: it can hold a token, and a fragment never goes to the server or into a `Referer`.
 */
export const loginPath = (returnTo: string): string =>
  `${LOGIN}#${new URLSearchParams({ next: returnTo }).toString()}`;

/**
 * The sign-in page, then back to `current` with its fragment. On the sign-in page: `/login`. The
 * origin of a sign-up goes from the home page to the sign-in page, and stays on it. On each other
 * page, `from` belongs to that page (the period of a runner) and stays in the return path.
 */
export const loginPathBackTo = (current: {
  pathname: string;
  search: string;
  hash: string;
}): string => {
  const source = signUpSourceOf(current.search);
  if (current.pathname.replace(/\/+$/, '') === LOGIN) return withSignUpSource(LOGIN, source);
  const home = current.pathname === HOME;
  const search = home ? withoutSignUpSource(current.search) : current.search;
  const back = safeReturnPath(current.pathname + search + current.hash);
  const login = back ? loginPath(back) : LOGIN;
  return home ? withSignUpSource(login, source) : login;
};

/** The return path of a `loginPath` fragment, when it is safe. */
export const returnPathOf = (hash: string): string | null =>
  safeReturnPath(new URLSearchParams(hash.replace(/^#/, '')).get('next'));
