import type { MessageDescriptor } from '@lingui/core';
import type { BreadcrumbParams, TrailCrumb } from '@scylla/core-sdk';

export interface BreadcrumbItem {
  label: string;
  highlight?: string;
  detail?: string;
  pathname: string;
}

export const breadcrumbsFor = (
  trail: readonly TrailCrumb[],
  params: BreadcrumbParams,
  translate: (message: MessageDescriptor) => string,
): BreadcrumbItem[] => {
  const items: BreadcrumbItem[] = [];
  for (const { breadcrumb, pathname } of trail) {
    const crumb = breadcrumb(params);
    if (!crumb) break;

    items.push({
      label: typeof crumb.label === 'string' ? crumb.label : translate(crumb.label),
      highlight: crumb.highlight,
      detail: crumb.detail && translate(crumb.detail),
      pathname,
    });
  }
  return items;
};

/** What the second sidebar shows, for the crumbs of the top bar. */
export interface SidebarRoot {
  /** The title that the second sidebar shows. It is never a crumb. */
  title: string;
  /** The row that the second sidebar marks as selected. Absent when a panel shows. */
  row?: { title: string; href: string };
  /** A panel that names its selected row. `name` is `undefined` while it is not known. */
  panel?: { name: string | undefined };
}

/** What the double sidebar shows now. */
export interface ShownSidebar {
  /** False while the access policy is not ready: the rows are not complete. */
  ready: boolean;
  /** Absent: the rail is alone, no second sidebar shows. */
  root?: SidebarRoot;
}

/** True when `pathname` is a page below `href`, by segments (not by a string prefix). */
const isBelow = (pathname: string, href: string): boolean =>
  pathname.startsWith(href.endsWith('/') ? href : `${href}/`) && pathname !== href;

/** Drops an item that has the same label and the same highlight as the item before it. */
const withoutRepeats = (items: readonly BreadcrumbItem[]): BreadcrumbItem[] =>
  items.filter(
    (item, index) =>
      index === 0 ||
      item.label !== items[index - 1].label ||
      item.highlight !== items[index - 1].highlight,
  );

/**
 * The crumbs of the top bar below what the second sidebar shows: its title is on the line of
 * the top bar, thus the crumbs do not repeat it.
 *
 * - A panel: its name is the one crumb (no crumb while it is not known).
 * - A selected row: the row (unless it has the text of the title), then the route crumbs below
 *   its page.
 * - No row: the route crumbs after the last one with the text of the title (all of them when
 *   none has it).
 */
export const sidebarCrumbs = (
  root: SidebarRoot,
  trail: readonly BreadcrumbItem[],
  pathname: string,
): BreadcrumbItem[] => {
  if (root.panel) return root.panel.name ? [{ label: root.panel.name, pathname }] : [];

  const { row } = root;
  if (row) {
    const first = row.title === root.title ? [] : [{ label: row.title, pathname: row.href }];
    return withoutRepeats([...first, ...trail.filter(item => isBelow(item.pathname, row.href))]);
  }

  const fromEnd = [...trail].reverse().findIndex(item => item.label === root.title);
  return withoutRepeats(fromEnd < 0 ? trail : trail.slice(trail.length - fromEnd));
};
