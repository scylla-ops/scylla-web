import type { Component, Snippet } from 'svelte';
import type { MessageDescriptor } from '@lingui/core';
import type { EntityIconProps, LucideIcon } from '@scylla/ui';
import type { BreadcrumbParams } from '../routing/crumb.struct.ts';
import type { RouteParams } from '../routing/route.struct.ts';
import type { RoutePermission } from './register.struct.ts';

/** How the core checks a route's `permission`. One module of the app provides it. */
export interface AccessPolicy {
  /** Reactive. Hides the sidebar links of the pages that would deny the user. */
  can: (permission: RoutePermission) => boolean;
  /** Reactive. `false` while the permissions load: the sidebar shows placeholders. */
  ready: () => boolean;
  /** Around every page that declares a `permission`. */
  guard: Component<{ permission: RoutePermission; children: Snippet }>;
}

/**
 * A group of sidebar links. The sections show in the order the modules declare them. Each group
 * and each link of a section is one item of the rail, unless `railItem` or `within` says otherwise.
 */
export interface NavSectionDefinition {
  id: string;
  title: MessageDescriptor;
  /** All the links of the section are one item at the end of the rail. */
  railItem?: { icon: LucideIcon };
  /**
   * The links replace the second sidebar of a rail item while the URL fills their parameters.
   * `titleParam` is the breadcrumb parameter with the title, e.g. the name of the open item.
   */
  within?: { railItem: string; titleParam: string };
  /**
   * The section has no item on the rail, and another part of the shell opens it. The second
   * sidebar shows its links while the URL is on one of them.
   */
  noRailItem?: boolean;
  /**
   * The icon of a section with `noRailItem`: the root of the trail of the top bar on its pages,
   * e.g. the icon of the control that opens the section. A section with `railItem` uses its icon.
   */
  icon?: LucideIcon;
  /**
   * The section is a space apart from the rest of the app, e.g. the administration of the server.
   * The pages of a mount that names it in `space` show in a frame of their own: no rail and no
   * brand, one column with all the links of the section, and a top bar with `icon`, the title of
   * the section, a trail that starts with the page, and `bar`, in place of `topBarEnd`.
   */
  space?: { icon: LucideIcon; bar?: Component };
}

/** A link that a module makes from data, e.g. one item of a list. */
export interface SecondSidebarLink {
  title: string;
  /** The URL that the link opens. */
  href: string;
  icon?: LucideIcon;
  /** The icon of the entity that the link opens, e.g. a project, in place of `icon`. */
  entityIcon?: EntityIconProps;
  /** Apart from the links before it. By default, only the first link of a module is apart. */
  apart?: boolean;
  /**
   * The folding section of the link, e.g. a group of projects. The links of one section come one
   * after the other; its title shows once, before the first of them. Unset: no section.
   */
  section?: SecondSidebarSection;
  /**
   * The link is the call to action of an empty section, e.g. « New project » of an empty group:
   * a muted row that is no page and does not count. Its `href` may be empty: the section then
   * shows with no row. Needs `section`.
   */
  placeholder?: boolean;
  /** A small live mark at the end of the row, e.g. a job that runs. At most one per link. */
  status?: SecondSidebarStatus;
}

/** A folding section of the links of a module in the second sidebar. */
export interface SecondSidebarSection {
  /** Unique in the links of the module, e.g. the id of a group. */
  key: string;
  title: string;
  /** Before the title, e.g. a pin. Unset: a folder, in `color`. */
  icon?: LucideIcon;
  /** The color of the folder: a color of the theme (`chart-2`) or `#RRGGBB`. Unset: grey. */
  color?: string;
  /** The links of the section are hidden; the title shows their number. */
  folded: boolean;
  /** A click on the title folds or unfolds the section: the module saves the new state. */
  onToggle: (folded: boolean) => void;
  /**
   * A "+" at the end of the title, e.g. a new project in this group. It shows on hover and on
   * focus with a mouse, always on a touch screen. Unset: no "+".
   */
  action?: SecondSidebarSectionAction;
}

/** The "+" of a section of the second sidebar: it opens `href`. */
export interface SecondSidebarSectionAction {
  /** The accessible name and the tooltip, e.g. `New project in Deploys`. */
  label: string;
  href: string;
}

/**
 * A small live mark of a link: the status shape of the tone, with its accessible name. `pending`:
 * a job waits, for a runner or for an approval.
 */
export interface SecondSidebarStatus {
  tone: 'running' | 'pending' | 'failed';
  label: string;
}

/** A search field above the links of the second sidebar. The module filters its own links. */
export interface SecondSidebarSearch {
  /** The accessible name of the field. */
  label: string;
  placeholder: string;
  value: string;
  onchange: (value: string) => void;
  /** Shown in place of the links when the search matches nothing. Unset while some link shows. */
  empty?: string;
}

/** What a module adds to the core's shell. */
export interface ShellContributions {
  /**
   * Below the sidebar links, e.g. the user menu. In the rail, it is in a container named `rail`
   * as wide as a row of the open rail: a label that must keep its open width while the rail
   * moves reads it with the `@min-[0px]/rail:` variant and `100cqw`. This container is also the
   * reference of a child with `position: fixed`: render a menu or a tooltip in a portal, out of
   * the rail.
   */
  sidebarFooter?: readonly Component[];
  /**
   * The first cell of the rail, e.g. the logo of the product: 56 x 68 px on the closed rail, as
   * wide as the open rail when it opens. The last extension wins. It gets no prop. It is inside
   * the `group` of the rail: a part that shows only on the open rail uses `SIDEBAR_FADE` or
   * `group-data-[state=expanded]:`, as a part of `sidebarFooter` does. With `SIDEBAR_FADE`, the
   * brand opens first (step 0), before the rows and the footers.
   */
  brand?: Component;
  /** At the right end of the top bar, e.g. a context switcher. */
  topBarEnd?: readonly Component[];
  /** Rendered once over the shell, e.g. a dialog. */
  overlays?: readonly Component[];
  /**
   * Rendered once over each page, in the shell or not (a public page too), e.g. a consent banner.
   * The core renders them after the router, in the order of the modules.
   */
  appOverlays?: readonly Component[];
  /**
   * The height in px of the band at the bottom of the view that an overlay always covers, e.g. a
   * launcher. The frame keeps this band free below its pages. The largest value wins.
   */
  bottomInset?: number;
  /** After the title of every sidebar link. `url` is the link's path in its mount. */
  navBadge?: Component<{ url: string }>;
  /** Called when the user opens a sidebar link. */
  onNavOpen?: (url: string) => void;
  /**
   * Links after the pages of the second sidebar, apart from them, e.g. the items of a list. The
   * sidebar calls it once, when it mounts, thus it can create a query. `shown` is reactive: the
   * id of what the second sidebar shows, a `NavGroup`, a section or the path of a link.
   */
  secondSidebarLinks?: (shown: () => string | undefined) => () => readonly SecondSidebarLink[];
  /**
   * A search field between the title and the links of the second sidebar, e.g. to filter the
   * links of `secondSidebarLinks`. Called once, like it. It returns nothing while there is no field.
   */
  secondSidebarSearch?: (shown: () => string | undefined) => () => SecondSidebarSearch | undefined;
  /**
   * Replace the second sidebar while it shows a rail item, e.g. with the controls of a page. The
   * key is the id of the rail item: a `NavGroup`, a section or the path of a link.
   */
  secondSidebarPanels?: Readonly<Record<string, Component>>;
  /**
   * Reactive. The crumb of a panel of `secondSidebarPanels`, with the same key: the name of the
   * row that the panel marks as selected, e.g. the open dashboard. It is the crumb after the root
   * of the trail, on a wide screen and on a phone: the crumbs of the route are not added to it.
   * `undefined`: not known yet, the trail shows the root alone. With no entry for a panel, the
   * trail shows the crumbs of the route after the root.
   */
  secondSidebarPanelCrumbs?: Readonly<Record<string, () => string | undefined>>;
  /**
   * Reactive. The icon of the entity crumb of a section with `within`, keyed by the id of that
   * section, e.g. the icon of the open project. `undefined`: not known yet, the crumb holds a
   * skeleton of the same size. With no entry, the entity crumb has no icon.
   */
  trailEntityIcons?: Readonly<Record<string, () => EntityIconProps | undefined>>;
  /** Reactive. Values for the breadcrumbs, in addition to the route parameters. */
  breadcrumbParams?: () => BreadcrumbParams;
  /** Reactive. Parameters of the mount paths in sidebar links, in addition to the route's. */
  linkParams?: () => RouteParams;
  /**
   * Reactive. The second line of the toast of the share button, e.g. who can open the link. The
   * last module that gives it wins.
   */
  shareHint?: () => string | undefined;
}

/** What the app knows of a query or a mutation that failed. */
export interface QueryErrorOptions {
  /** From the `meta` of each place that reads the query: each of them shows this error itself. */
  showsOwnError?: true;
  /** From the `meta` of one place at least: it has nothing to show the error, so it gets the toast. */
  toastsLoadError?: true;
  /** The last fetch of this query failed too, so the user was told already. */
  repeated?: true;
  /** The query has no data: the place of the data shows the error. */
  noData?: true;
}

/** Every query and mutation error goes here. Do not add an `onError` toast in a query. */
export type QueryErrorHandler = (
  error: unknown,
  source: 'query' | 'mutation',
  options?: QueryErrorOptions,
) => void;

/** Whether a failing query should retry again. `false` vetoes it; `true`/`undefined` keeps the default (3 attempts). */
export type QueryRetryPolicy = (failureCount: number, error: unknown) => boolean | undefined;
