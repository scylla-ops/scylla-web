import type { Component, Snippet } from 'svelte';
import type {
  AccessPolicy,
  BreadcrumbFn,
  LayoutComponent,
  MountDefinition,
  PageLoader,
  RouteMount,
  RoutePermission,
  RouteShare,
  RouteSource,
  RouteWrapper,
} from '@scylla/core-sdk';
import { flattenModuleRoutes, mergeSamePath, type FlatRoute } from './flatten-routes.ts';
import {
  bySpecificity,
  joinPath,
  pathKey,
  splitPath,
  startsWithPath,
  type RoutePath,
} from './route-path.ts';

/** The frame of the shell. `space`: the space of the page, from its mount. */
export type ShellComponent = Component<{ children: Snippet; space?: string }>;

export interface AppRouterConfig {
  mounts: Readonly<Record<RouteMount, MountDefinition>>;
  modules: readonly RouteSource[];
  /** Rendered without any layout. */
  fallback: Component;
  /** Around the pages of a root mount that asks for the shell. */
  shell?: ShellComponent;
  /** Around every page that declares a `permission`. */
  guard?: AccessPolicy['guard'];
}

/** A crumb on the way to a page, and how many URL segments its path covers. */
export interface TrailMark {
  breadcrumb: BreadcrumbFn;
  depth: number;
}

/** A page or a redirect, with everything needed to render it. */
export interface CompiledRoute {
  mount: RouteMount;
  /** From the root, e.g. `[':workspaceSlug', 'runners']`. */
  path: RoutePath;
  page?: PageLoader;
  redirect?: string;
  permission?: RoutePermission;
  /** The params whose change keeps the page mounted. */
  inPageParams?: readonly string[];
  /** The share button of the top bar. */
  share?: RouteShare;
  /** The layout of the root mount, around the shell. */
  layout?: LayoutComponent;
  /** The root mount renders its pages inside the shell. */
  shell: boolean;
  /** The space of the nearest mount that names one: the shell shows the frame of that space. */
  space?: string;
  /** From the outermost. */
  wrappers: readonly RouteWrapper[];
  /** From the root. */
  trail: readonly TrailMark[];
}

export interface RouteTable {
  routes: readonly CompiledRoute[];
  fallback: Component;
  /** The layout of the root mount of the shell: the fallback inside the shell needs it too. */
  shellLayout?: LayoutComponent;
  shell?: ShellComponent;
  guard?: AccessPolicy['guard'];
}

type Mounts = AppRouterConfig['mounts'];

export const mountChain = (mount: RouteMount, mounts: Mounts): MountDefinition[] => {
  const definition = mounts[mount] as MountDefinition | undefined;
  if (!definition) throw new Error(`No extension declares the mount "${mount}".`);

  const { parent } = definition;
  return [...(parent ? mountChain(parent, mounts) : []), definition];
};

/** The path of a mount from the root, e.g. `project` → `/:workspaceSlug/projects/:projectId`. */
export const mountPath = (mount: RouteMount, mounts: Mounts): RoutePath =>
  mountChain(mount, mounts).flatMap(definition => splitPath(definition.path));

const mountCrumbs = (mounts: Mounts): FlatRoute[] =>
  Object.keys(mounts).flatMap(mount => {
    const { breadcrumb } = mounts[mount];
    return breadcrumb ? [{ mount, path: [], breadcrumb, declaredBy: [`mount "${mount}"`] }] : [];
  });

/** Moves a route from its mount to the root: `runners` → `:workspaceSlug/runners`. */
const placeInMount = (route: FlatRoute, mounts: Mounts): FlatRoute => ({
  ...route,
  path: [...mountPath(route.mount, mounts), ...route.path],
});

/** The paths of the mounts where a trail starts. */
const rootCrumbPaths = (mounts: Mounts): RoutePath[] =>
  Object.keys(mounts)
    .filter(mount => mounts[mount].rootCrumb)
    .map(mount => mountPath(mount, mounts));

/**
 * The crumbs of a page: those of every path its own path starts with, from the
 * root. So the page of `jobs/:jobId` shows the crumb that another module
 * declares on `jobs`. Under a mount with `rootCrumb`, the trail starts at that mount.
 */
export const trailOf = (
  path: RoutePath,
  crumbs: readonly { path: RoutePath; breadcrumb: BreadcrumbFn }[],
  roots: readonly RoutePath[] = [],
): TrailMark[] => {
  const start = Math.max(
    0,
    ...roots.filter(root => startsWithPath(path, root)).map(root => root.length),
  );
  return crumbs
    .filter(crumb => startsWithPath(path, crumb.path) && crumb.path.length >= start)
    .sort((a, b) => a.path.length - b.path.length)
    .map(crumb => ({ breadcrumb: crumb.breadcrumb, depth: crumb.path.length }));
};

const assertGuarded = (routes: readonly CompiledRoute[], guard: RouteTable['guard']): void => {
  const gated = routes.find(route => route.permission !== undefined);
  if (gated && !guard) {
    throw new Error(
      `"${joinPath(gated.path)}" declares a \`permission\`, but no extension gives an access policy.`,
    );
  }
};

const assertUnique = (routes: readonly CompiledRoute[]): void => {
  const seen = new Set<string>();
  for (const { path } of routes) {
    const key = pathKey(path);
    if (seen.has(key)) throw new Error(`Two mounts declare a page on "${joinPath(path)}".`);
    seen.add(key);
  }
};

/**
 * Turns the route declarations into the flat table the router matches against.
 *
 * 1. `flattenModuleRoutes` unfolds each module's tree and merges what several
 *    modules — and the mounts, for their crumbs — declare on one path.
 * 2. `placeInMount` gives each route its full path from the root.
 * 3. Each page or redirect becomes a `CompiledRoute`, with the layout and the
 *    wrappers of its mount and the crumbs of its `trailOf`.
 * 4. The routes are sorted `bySpecificity`, so the first match is the right one.
 *
 * It throws on a declaration that cannot be routed, so a mistake fails at startup
 * and in the tests rather than on the page.
 */
export const compileRoutes = ({
  mounts,
  modules,
  fallback,
  shell,
  guard,
}: AppRouterConfig): RouteTable => {
  const declared = mergeSamePath([...mountCrumbs(mounts), ...flattenModuleRoutes(modules)]).map(
    route => placeInMount(route, mounts),
  );
  const crumbs = declared.flatMap(({ path, breadcrumb }) =>
    breadcrumb ? [{ path, breadcrumb }] : [],
  );
  const roots = rootCrumbPaths(mounts);

  const routes: CompiledRoute[] = declared
    .filter(route => route.page || route.redirect)
    .map(({ mount, path, page, redirect, permission, inPageParams, share }) => {
      const chain = mountChain(mount, mounts);
      const space = [...chain].reverse().find(definition => definition.space)?.space;
      return {
        mount,
        path,
        page,
        redirect,
        permission,
        ...(inPageParams && { inPageParams }),
        ...(share && { share }),
        layout: chain[0].layout,
        shell: chain[0].shell ?? false,
        ...(space && { space }),
        wrappers: chain.flatMap(definition => (definition.wrapper ? [definition.wrapper] : [])),
        trail: trailOf(path, crumbs, roots),
      };
    })
    .sort((a, b) => bySpecificity(a.path, b.path));

  assertUnique(routes);
  assertGuarded(routes, guard);
  const shellLayout = routes.find(route => route.shell && route.layout)?.layout;
  return { routes, fallback, ...(shellLayout && { shellLayout }), shell, guard };
};
