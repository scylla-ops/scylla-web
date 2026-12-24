import { createQuery } from '@scylla/core-sdk';
import { createSearchParams } from '@platform/context';
import { repositoryLinkQueries, type RepositoryLink } from '@base/features/integrations';
import { createGitEvents } from '@base/features/pipeline';
import { triggerQueries } from '@base/features/triggers/presentation/triggers.queries.ts';
import * as triggersNavigation from '@base/features/triggers/presentation/mappers/triggers-navigation.mapper.ts';
import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';
import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
import { createPipelineOrigin } from '../../../pipeline-origin.state.svelte.ts';

/**
 * The page that creates a trigger of a pipeline, or edits one of them (`triggerId`). The trigger
 * comes from the list the triggers page reads: the same query, the same cache entry. The link of
 * the project tells if the Git kinds are possible, and on which provider. `?kind=webhook` picks the
 * kind of a new trigger in advance.
 */
export const createTriggerEditorView = (
  projectId: () => string,
  pipelineId: () => string,
  triggerId: () => string | undefined,
) => {
  const isEdit = $derived(triggerId() !== undefined);

  const query = createQuery(() => ({
    ...triggerQueries.byPipeline(pipelineId()),
    enabled: isEdit && pipelineId() !== '',
  }));

  const linkQuery = createQuery(() => repositoryLinkQueries.byProject(projectId()));
  const origin = createPipelineOrigin(pipelineId);
  const search = createSearchParams(['kind']);
  const gitEvents = createGitEvents({ projectId, pipelineId });

  const trigger = $derived.by(() => {
    const id = triggerId();
    if (id === undefined) return null;
    return (query.data ?? []).find(candidate => candidate.id === id) ?? null;
  });

  // Only an edit reads the list: the cache can hold a failure of the page of the triggers.
  const failure = $derived(isEdit ? titledLoadFailureOf(query, triggersMessages.loadError) : undefined);

  return {
    get isEdit() {
      return isEdit;
    },
    /** `null` when creating, and while an edited trigger loads. */
    get trigger() {
      return trigger;
    },
    /** The triggers did not load: nobody knows if the edited one exists. */
    get failure() {
      return failure;
    },
    /** An edit with no list and no failure: also while the read waits for the network. */
    get isLoading() {
      return isEdit && !query.data && !failure;
    },
    /** Edit asked for a trigger that is not in the pipeline: the list loaded without it. */
    get isUnavailable() {
      return isEdit && query.data !== undefined && trigger === null;
    },
    /** A trigger of the `on` table of a pipeline file: only the file changes it. */
    get isFromFile() {
      return trigger?.fromFile === true;
    },
    /** `null` with no link; absent while it loads, or without the right to read it. */
    get link(): RepositoryLink | null | undefined {
      return linkQuery.data;
    },
    get isFilePipeline() {
      return origin.isFile;
    },
    /** The kind of a new trigger, from the URL. None: the form picks a schedule. */
    get initialKind() {
      return triggersNavigation.kindFromSearch(search.values.kind);
    },
    /** The opt-in of an admin for the Git kinds of an editor pipeline in a project of files. */
    gitEvents,
    leave: () => triggersNavigation.toList(pipelineId()),
    toRepository: () => triggersNavigation.toRepository(projectId()),
  };
};

export type TriggerEditorView = ReturnType<typeof createTriggerEditorView>;
