import { repositoryLinkQueries } from '@base/features/integrations';
import { can, Permission } from '@platform/authz';
import { createSearchParams, scyllaNavigate } from '@platform/context';
import { createQuery } from '@scylla/core-sdk';
import { newPipeline } from '@base/features/pipeline/domain/entities/pipeline.entity.ts';
import {
  PIPELINE_STARTERS,
  starterIdOf,
  type PipelineStarterId,
} from '@base/features/pipeline/domain/structs/pipeline-starter.struct.ts';
import { toDocument } from '@base/features/pipeline/presentation/mappers/pipeline-document.mapper.ts';
import { returnToProject } from '@base/features/pipeline/presentation/pipeline.queries.ts';

/**
 * The new pipeline of the create page: its starter, in the URL (`?starter=tests`), the draft that
 * the starter gives, the question before a starter replaces a draft with changes, and the page
 * after Create: the form of a push trigger for a starter that runs at each push, else the project.
 */
export const createPipelineCreation = (projectId: () => string | undefined) => {
  const search = createSearchParams(['starter']);
  const starter = $derived(starterIdOf(search.values.starter));
  const initialScript = $derived.by(() => {
    const id = projectId();
    return id ? toDocument(newPipeline(id, starter)) : undefined;
  });

  // Only a link that is known to be absent stops the push trigger: the form tells the rest.
  const link = createQuery(() => ({
    ...repositoryLinkQueries.byProject(projectId() ?? ''),
    meta: { toastsLoadError: true },
  }));
  const opensPushTrigger = $derived(
    !!starter &&
      PIPELINE_STARTERS[starter].trigger === 'push' &&
      can(Permission.MANAGE_TRIGGERS, { projectId: projectId() }) &&
      link.data !== null,
  );

  /** The starter that waits for the confirmation. `undefined`: no question. */
  let pending = $state<PipelineStarterId | null | undefined>(undefined);

  const apply = (next: PipelineStarterId | null) => search.write({ starter: next ?? '' });

  return {
    /** `null`: the blank pipeline. */
    get starter() {
      return starter;
    },
    get initialScript() {
      return initialScript;
    },
    /** A starter that replaces a draft with changes. */
    get pending() {
      return pending;
    },

    pick(next: PipelineStarterId | null, dirty: boolean) {
      if (next === starter) return;
      if (dirty) pending = next;
      else apply(next);
    },
    confirm() {
      if (pending !== undefined) apply(pending);
      pending = undefined;
    },
    cancel() {
      pending = undefined;
    },

    /** Goes on after Create, once the editor holds no unsaved change. */
    leave(created: { id: string; name: string }) {
      if (opensPushTrigger)
        scyllaNavigate.goToTriggers(created.id, created.name, { newKind: 'push' });
      else returnToProject();
    },
  };
};
