import { i18n } from '@lingui/core';
import { toast } from '@scylla/ui/utils';
import { ToastMessages } from '@shared/utils/toast-messages.ts';
import { createMutation, createQuery } from '@scylla/core-sdk';
import { createDialogTarget } from '@scylla/ui/state';
import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
import { repositoryLinkQueries } from '@base/features/integrations';
import { createGitEvents, type PipelineStartPanelContext } from '@base/features/pipeline';
import {
  GIT_KINDS,
  isGitSource,
  type TriggerDraftKind,
  type TriggerEntity,
} from '@base/features/triggers/domain/entities/trigger.entity.ts';
import * as triggersNavigation from '@base/features/triggers/presentation/mappers/triggers-navigation.mapper.ts';
import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';
import {
  addableKinds,
  triggerGroups,
} from '@base/features/triggers/presentation/presenters/trigger-panel.presenter.ts';
import {
  triggerMutations,
  triggerQueries,
} from '@base/features/triggers/presentation/triggers.queries.ts';
import { createPipelineOrigin } from '@base/features/triggers/presentation/ui/pipeline-origin.state.svelte.ts';

/**
 * The triggers of a pipeline in the panel of its start node: the ones of the `on` table of its
 * file, read only, then the ones that Scylla keeps, with a switch, Edit and Delete. A new schedule
 * is a short form in the panel; another kind, and the inputs, open the full editor. The same
 * queries as the triggers page: one cache entry.
 */
export const createPipelineTriggersPanel = (context: () => PipelineStartPanelContext) => {
  const pipelineId = () => context().pipelineId;

  const query = createQuery(() => triggerQueries.byPipeline(pipelineId()));
  const linkQuery = createQuery(() => repositoryLinkQueries.byProject(context().projectId));
  const origin = createPipelineOrigin(pipelineId);
  // The opt-in lives in the cache of the pipeline: the triggers page and the type picker read the same.
  const gitEvents = createGitEvents({ projectId: () => context().projectId, pipelineId });
  const setEnabled = createMutation(() => triggerMutations.setEnabled(pipelineId()));
  const remove = createMutation(() => triggerMutations.remove(pipelineId()));

  let adding = $state(false);
  const deleting = createDialogTarget<TriggerEntity>();

  const triggers = $derived(query.data ?? []);
  const groups = $derived(triggerGroups(triggers));

  return {
    get isLoading() {
      return query.isLoading && !this.failure;
    },
    /** The first load failed. A failed refetch keeps the rows. */
    get failure() {
      return titledLoadFailureOf(query, triggersMessages.loadError);
    },
    get triggers() {
      return triggers;
    },
    get fromFile() {
      return groups.fromFile;
    },
    get stored() {
      return groups.stored;
    },
    get isFile() {
      return origin.isFile;
    },
    /** GitLab names a pull request "merge request". */
    get provider() {
      return linkQuery.data?.provider;
    },
    get kinds() {
      return addableKinds(origin.isFile, linkQuery.data);
    },
    get gitEvents() {
      return gitEvents;
    },
    /** The Git kinds wait for the opt-in of an admin: the menu disables them. */
    get gitOff(): boolean {
      return gitEvents.needed && !gitEvents.allowed;
    },
    isGitKind(kind: TriggerDraftKind) {
      return (GIT_KINDS as readonly string[]).includes(kind);
    },
    /** The note shows while the opt-in is on, so that an admin can revoke it, or a Git row waits for it. */
    get showGitNote(): boolean {
      return (
        gitEvents.needed && (gitEvents.allowed || triggers.some(row => isGitSource(row.source)))
      );
    },
    /** The short form of a new schedule is open. */
    get adding() {
      return adding;
    },
    add(kind: TriggerDraftKind) {
      if (kind === 'cron') adding = true;
      else triggersNavigation.toCreate(pipelineId(), kind);
    },
    closeForm() {
      adding = false;
    },
    toFullEditor() {
      triggersNavigation.toCreate(pipelineId(), 'cron');
    },
    toList() {
      triggersNavigation.toList(pipelineId());
    },
    setEnabled(trigger: TriggerEntity, enabled: boolean) {
      setEnabled.mutate({ triggerId: trigger.id, enabled });
    },
    edit(trigger: TriggerEntity) {
      triggersNavigation.toEdit(pipelineId(), trigger.id);
    },
    get deleting() {
      return deleting.current;
    },
    /** The trigger that the confirmation names: it stays while the dialog closes. */
    get deletingShown() {
      return deleting.shown;
    },
    askDelete(trigger: TriggerEntity) {
      deleting.open(trigger);
    },
    cancelDelete() {
      deleting.close();
    },
    confirmDelete() {
      const trigger = deleting.current;
      deleting.close();
      if (!trigger) return;
      remove
        .mutateAsync(trigger.id)
        .then(() => toast.success(i18n._(ToastMessages.TRIGGER_DELETE)))
        .catch(() => {
          // The global mutation handler toasts the error.
        });
    },
  };
};

export type PipelineTriggersPanel = ReturnType<typeof createPipelineTriggersPanel>;
