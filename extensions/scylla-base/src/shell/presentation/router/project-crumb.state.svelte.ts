import type { EntityIconProps } from '@scylla/ui';
import { routeParams } from '@scylla/core-sdk';

/** The icon of the project that `cleanContext` read, with the id of that project. */
let current = $state<{ id: string; props: EntityIconProps } | undefined>();

/**
 * Reactive. The icon of the project of the URL, for the entity crumb of the top bar. `undefined`
 * while the project of the URL is not read: the crumb then holds a skeleton, never the icon of the
 * project before.
 */
export const projectCrumbIcon = (): EntityIconProps | undefined =>
  current && current.id === routeParams().projectId ? current.props : undefined;

export const setProjectCrumbIcon = (next: { id: string; props: EntityIconProps } | undefined) => {
  current = next;
};

/** Forgets the icon of a project that the URL left. A newer project keeps its icon. */
export const clearProjectCrumbIcon = (projectId: string) => {
  if (current?.id === projectId && routeParams().projectId !== projectId) current = undefined;
};
