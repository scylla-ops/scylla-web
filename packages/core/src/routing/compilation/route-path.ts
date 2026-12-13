import type { RouteParams } from '@scylla/core-sdk';

/**
 * A route path as a list of segments: `/:workspaceSlug/runners` is
 * `[':workspaceSlug', 'runners']`. A segment that starts with `:` is a parameter.
 */
export type RoutePath = readonly string[];

/** `'runners/:runnerId'` → `['runners', ':runnerId']`. Empty segments are dropped. */
export const splitPath = (path = ''): string[] => path.split('/').filter(Boolean);

/** `['runners', ':runnerId']` → `'/runners/:runnerId'`. */
export const joinPath = (path: RoutePath): string => `/${path.join('/')}`;

export const isParam = (segment: string): boolean => segment.startsWith(':');

/**
 * The identity of a path. Parameter names do not count: `/users/:id` and
 * `/users/:userId` are the same URLs, so they are the same route.
 */
export const pathKey = (path: RoutePath): string =>
  joinPath(path.map(segment => (isParam(segment) ? ':' : segment)));

/** True when `path` starts with every segment of `prefix`. A path is its own prefix. */
export const startsWithPath = (path: RoutePath, prefix: RoutePath): boolean =>
  prefix.length <= path.length && pathKey(path.slice(0, prefix.length)) === pathKey(prefix);

/**
 * Orders the more specific path first: at the first segment where the two
 * differ in kind, a static segment beats a parameter. So `/login` is tried
 * before `/:workspaceSlug`. With no such segment, the shorter path comes first, so
 * the order stays consistent for any list of paths.
 */
export const bySpecificity = (a: RoutePath, b: RoutePath): number => {
  for (let index = 0; index < Math.min(a.length, b.length); index++) {
    const rank = Number(isParam(a[index])) - Number(isParam(b[index]));
    if (rank !== 0) return rank;
  }
  return a.length - b.length;
};

/** `[':workspaceSlug', 'runners']` with `{ workspaceSlug: 'acme' }` → `/acme/runners`. `null` when a parameter has no value. */
export const fillPath = (pattern: RoutePath, params: RouteParams): string | null => {
  const segments: string[] = [];
  for (const segment of pattern) {
    const value = isParam(segment) ? params[segment.slice(1)] : segment;
    if (!value) return null;
    segments.push(isParam(segment) ? encodeURIComponent(value) : value);
  }
  return joinPath(segments);
};

/**
 * The target of a redirect, with the value of each `:name` segment from the params of the route:
 * `/admin/:page` with `{ page: 'users' }` → `/admin/users`. A segment with no value stays.
 */
export const fillTarget = (target: string, params: RouteParams): string =>
  target
    .split('/')
    .map(segment => {
      const value = isParam(segment) ? params[segment.slice(1)] : undefined;
      return value ? encodeURIComponent(value) : segment;
    })
    .join('/');
