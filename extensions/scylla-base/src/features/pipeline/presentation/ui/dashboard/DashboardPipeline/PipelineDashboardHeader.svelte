<script lang="ts">
  import KeyIcon from '@lucide/svelte/icons/key';
  import UsersIcon from '@lucide/svelte/icons/users';
  import { loadProjectTitle } from '@base/features/project';
  import { Permission, can } from '@platform/authz';
  import { scyllaNavigate } from '@platform/context';
  import { createMutation } from '@scylla/core-sdk';
  import { Button, Skeleton } from '@scylla/ui/primitives';
  import { FeatureHeader } from '@scylla/ui';
  import { createFeatureSelection } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { pipelineMutations } from '@base/features/pipeline/presentation/pipeline.queries.ts';
  import { pipelineMessages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';

  interface Props {
    /** `undefined` while the list loads: no `0` shows then. */
    numberOfPipelines: number | undefined;
    pipelineIds: string[];
    projectId?: string;
    /** The repository that the project is linked to, e.g. `acme/api`. */
    repository?: string;
  }

  let { numberOfPipelines, pipelineIds, projectId, repository }: Props = $props();

  const deletePipeline = createMutation(() => pipelineMutations.remove());

  // A getter: the ids arrive later.
  const selection = createFeatureSelection('pipelines', () => pipelineIds, {
    deleteItem: id => deletePipeline.mutateAsync(id),
  });

  const canCreate = $derived(can(Permission.CREATE_PIPELINE));
  const canDelete = $derived(can(Permission.DELETE_PIPELINE));
  const canListMembers = $derived(can(Permission.LIST_PROJECT_MEMBERS));
  const canListSecrets = $derived(can(Permission.LIST_SECRETS));
</script>

{#snippet projectShortcuts()}
  {#if canListMembers}
    <Button variant="outline" onclick={() => scyllaNavigate.goToSubRoute('members')}>
      <UsersIcon class="text-primary" />
      {t(pipelineMessages.members)}
    </Button>
  {/if}
  {#if canListSecrets}
    <Button variant="outline" onclick={() => scyllaNavigate.goToSubRoute('secrets')}>
      <KeyIcon class="text-primary" />
      {t(pipelineMessages.secrets)}
    </Button>
  {/if}
{/snippet}

<!-- A loader from the barrel: the icon and the name of the project. -->
{#snippet projectIcon()}
  {#if projectId}
    <!-- The place of the icon is there from the start: the title does not move. -->
    {#await loadProjectTitle()}
      <Skeleton class="size-12 rounded-xl" />
    {:then title}
      <title.default part="icon" {projectId} {repository} />
    {/await}
  {/if}
{/snippet}

{#snippet projectName()}
  {#if projectId}
    {#await loadProjectTitle() then title}
      <title.default part="name" {projectId} {repository} />
    {/await}
  {/if}
{/snippet}

<FeatureHeader
  count={numberOfPipelines}
  label={t(pipelineMessages.pipeline)}
  pluralLabel={t(pipelineMessages.pipelines)}
  leading={projectIcon}
  underLabel={projectName}
  onNew={() => scyllaNavigate.goToCreatePipeline()}
  newLabel={t(pipelineMessages.newPipeline)}
  canNew={canCreate}
  newDeniedReason={t(pipelineMessages.createDenied)}
  {canDelete}
  deleteDeniedReason={t(pipelineMessages.deleteDenied)}
  extraActions={projectShortcuts}
  {...selection.headerProps}
/>
