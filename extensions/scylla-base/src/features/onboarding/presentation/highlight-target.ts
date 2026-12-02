import { Permission, can } from '@platform/authz';
import { contextStore, navigateTo, scyllaNavigate } from '@platform/context';
import { navLinks } from '@scylla/core-sdk';
import { requestCommandBar } from '@shared/presentation/command-bar-request.state.svelte.ts';
import type { HighlightTarget } from './release-notes.ts';

/** The nav section of the pages of the server. */
const ADMIN_SECTION = 'instance';

/** The template choice of a new pipeline in the open project, else the projects to pick one. */
const newPipeline = () => {
  if (contextStore.getState().project.id) scyllaNavigate.goToCreatePipeline();
  else scyllaNavigate.goToWorkspaceRoute('projects');
};

/**
 * Reactive. What the link of a highlight does, or `null` for a user who may not use it: the page
 * would refuse them, so the link does not show.
 */
export const highlightAction = (target: HighlightTarget): (() => void) | null => {
  switch (target.kind) {
    case 'page':
      return target.permission && !can(target.permission)
        ? null
        : () => scyllaNavigate.goToWorkspaceRoute(target.url);
    case 'admin': {
      // As "Instance administration" in the user menu: the first page that the person may open.
      const href = navLinks().find(link => link.section.id === ADMIN_SECTION)?.href;
      return href ? () => navigateTo(href) : null;
    }
    case 'action':
      switch (target.id) {
        case 'open-command-bar':
          return requestCommandBar;
        case 'start-search-tour':
          // Loaded at the click: the code of the tours stays out of the chunk of the caller.
          return () => void import('./start-tour.ts').then(tour => tour.startTourById('search'));
        case 'new-pipeline':
          return can(Permission.CREATE_PIPELINE) ? newPipeline : null;
      }
  }
};
