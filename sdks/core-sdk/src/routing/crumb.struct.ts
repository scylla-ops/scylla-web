import type { MessageDescriptor } from '@lingui/core';

/** The route parameters, and the values that the extensions add (`ShellContributions.breadcrumbParams`). */
export type BreadcrumbParams = Readonly<Record<string, string | undefined>>;

/**
 * A descriptor is translated; a text is data, shown as it is. Descriptors, so that routes can be
 * declared in a plain `.ts` file. A crumb shows one name: the name of its entity or of its page.
 */
export interface Crumb {
  label: MessageDescriptor | string;
  /** A tooltip on the crumb, e.g. the full id of a job when the label is a short id. */
  tooltip?: MessageDescriptor | string;
  /**
   * This crumb takes the place of the route crumb before it, e.g. a second step of a page that
   * keeps the trail of its first step. The route before it must have a crumb.
   */
  replacesParent?: boolean;
  /** The person has no right to open its page: the crumb is a text, not a link. */
  locked?: boolean;
}

/**
 * `null`: this crumb and the ones after it do not show. The page below a missing entity has no
 * trail of its own.
 */
export type BreadcrumbFn = (params: BreadcrumbParams) => Crumb | null;

/** A crumb of the current page, and the URL it links to. */
export interface TrailCrumb {
  breadcrumb: BreadcrumbFn;
  pathname: string;
}
