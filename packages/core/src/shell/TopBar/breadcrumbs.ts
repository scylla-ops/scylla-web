import type { MessageDescriptor } from '@lingui/core';
import type { BreadcrumbParams, TrailCrumb } from '@scylla/core-sdk';
import type { EntityIconProps, LucideIcon } from '@scylla/ui';

/** A crumb of the route, translated. */
export interface BreadcrumbItem {
  label: string;
  tooltip?: string;
  pathname: string;
  /** A text, not a link. */
  locked?: boolean;
}

const textOf = (
  value: MessageDescriptor | string,
  translate: (message: MessageDescriptor) => string,
): string => (typeof value === 'string' ? value : translate(value));

/**
 * The crumbs of the route, up to the first one that gives `null`. A crumb with `replacesParent`
 * takes the place of the crumb before it.
 */
export const breadcrumbsFor = (
  trail: readonly TrailCrumb[],
  params: BreadcrumbParams,
  translate: (message: MessageDescriptor) => string,
): BreadcrumbItem[] => {
  const items: BreadcrumbItem[] = [];
  for (const { breadcrumb, pathname } of trail) {
    const crumb = breadcrumb(params);
    if (!crumb) break;
    if (crumb.replacesParent) items.pop();

    items.push({
      label: textOf(crumb.label, translate),
      ...(crumb.tooltip !== undefined && { tooltip: textOf(crumb.tooltip, translate) }),
      ...(crumb.locked && { locked: true }),
      pathname,
    });
  }
  return items;
};

/** One crumb of the trail of the top bar. */
export interface TrailItem {
  /** The rail item, the entity of a section with `within`, the selected row, or a route crumb. */
  kind: 'root' | 'entity' | 'page' | 'route';
  label: string;
  /** The URL that the crumb opens. */
  pathname: string;
  /** The glyph of the root. */
  icon?: LucideIcon;
  /** The icon of the entity. Reactive. `undefined`: not known yet. */
  entityIcon?: () => EntityIconProps | undefined;
  tooltip?: string;
  /** A text, not a link. */
  locked?: boolean;
}

/** Where the trail starts: what the rail and the second sidebar show for the URL. */
export interface TrailSource {
  /** The rail item of the URL, and its first page. */
  root: { title: string; href: string; icon?: LucideIcon };
  /** The open entity of a section with `within` (the title of the second sidebar), and its first page. */
  entity?: { title: string; href: string; icon?: () => EntityIconProps | undefined };
  /** The row that the second sidebar selects. */
  row?: { title: string; href: string };
  /** A panel that names its selected row. `name` is `undefined` while it is not known. */
  panel?: { name: string | undefined };
  /**
   * True: the trail has no root crumb and starts with the page (a space: its title is the start
   * point). The page keeps its crumb also when it has the title of the root.
   */
  rootHidden?: boolean;
}

/** What the double sidebar shows now. */
export interface ShownSidebar {
  /** False while the access policy is not ready: the rows are not complete. */
  ready: boolean;
  /** Absent: the rail is alone, no second sidebar shows. */
  source?: TrailSource;
}

/** True when `pathname` is a page below `href`, by segments (not by a string prefix). */
const isBelow = (pathname: string, href: string): boolean =>
  pathname.startsWith(href.endsWith('/') ? href : `${href}/`) && pathname !== href;

/** Drops an item that has the same label as the item before it. */
const withoutRepeats = (items: readonly TrailItem[]): TrailItem[] =>
  items.filter((item, index) => index === 0 || item.label !== items[index - 1].label);

const routeItem = (item: BreadcrumbItem): TrailItem => ({ kind: 'route', ...item });

/** The crumbs after the root and the entity: the page, then the route crumbs below it. */
const pageItems = (
  source: TrailSource,
  routeItems: readonly BreadcrumbItem[],
  pathname: string,
): TrailItem[] => {
  const { root, entity, row, panel, rootHidden } = source;
  if (panel) return panel.name ? [{ kind: 'page', label: panel.name, pathname }] : [];

  if (row) {
    // The page that has the name of the root (the library) is the root itself.
    const page: TrailItem[] =
      row.title === root.title && !rootHidden
        ? []
        : [{ kind: 'page', label: row.title, pathname: row.href }];
    const below = routeItems.filter(item => isBelow(item.pathname, row.href)).map(routeItem);
    return withoutRepeats([...page, ...below]);
  }

  // No row: the route crumbs after the last one with the name of the entity or of the root.
  const title = entity?.title ?? root.title;
  const fromEnd = [...routeItems].reverse().findIndex(item => item.label === title);
  const after = fromEnd < 0 ? routeItems : routeItems.slice(routeItems.length - fromEnd);
  return withoutRepeats(after.map(routeItem));
};

/**
 * The trail of the top bar: the root (the rail item), the entity of a section with `within`,
 * the selected row (or the name that a panel gives), then the route crumbs below the row, by
 * segments. The route crumbs above the row never show: the root and the row say the same.
 * With `rootHidden`, the trail starts with the page.
 */
export const trailFor = (
  source: TrailSource,
  routeItems: readonly BreadcrumbItem[],
  pathname: string,
): TrailItem[] => {
  const { root, entity, rootHidden } = source;
  return [
    ...(rootHidden
      ? []
      : [
          {
            kind: 'root',
            label: root.title,
            pathname: root.href,
            icon: root.icon,
          } satisfies TrailItem,
        ]),
    ...(entity
      ? [
          {
            kind: 'entity',
            label: entity.title,
            pathname: entity.href,
            entityIcon: entity.icon,
          } satisfies TrailItem,
        ]
      : []),
    ...pageItems(source, routeItems, pathname),
  ];
};

/**
 * The index of the current crumb: the last one, or none while a panel does not know its name
 * (the root then stays a link).
 */
export const currentIndex = (source: TrailSource, trail: readonly TrailItem[]): number =>
  source.panel && !source.panel.name ? -1 : trail.length - 1;
