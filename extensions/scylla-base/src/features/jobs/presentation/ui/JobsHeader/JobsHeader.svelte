<script lang="ts">
  import PlayIcon from '@lucide/svelte/icons/play';
  import RefreshCwIcon from '@lucide/svelte/icons/refresh-cw';
  import { loadNoRunnersNotice } from '@base/features/apps';
  import { Permission, can } from '@platform/authz';
  import { createMutation } from '@scylla/core-sdk';
  import { Button, Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { CopyableText, FeatureHeader } from '@scylla/ui';
  import { createFeatureSelection } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { jobMutations } from '@base/features/jobs/presentation/jobs.queries.ts';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';

  interface Props {
    /** `undefined` while the list loads: no `0` shows then. */
    numberOfJobs: number | undefined;
    jobIds: string[];
    pipelineId: string;
    /** A job waits: the header says so when no runner is connected. */
    hasPendingJobs?: boolean;
    onRefresh: () => void;
    /** Given by the route's owner: running is a pipeline operation. */
    onRun?: () => Promise<void>;
  }

  let {
    numberOfJobs,
    jobIds,
    pipelineId,
    hasPendingJobs = false,
    onRefresh,
    onRun,
  }: Props = $props();

  const deleteJob = createMutation(() => jobMutations.remove(pipelineId));

  // A getter: the ids arrive later.
  const selection = createFeatureSelection('jobs', () => jobIds, {
    deleteItem: id => deleteJob.mutateAsync(id),
  });

  const canRun = $derived(can(Permission.RUN_PIPELINE));
  const canDelete = $derived(can(Permission.DELETE_JOB));
</script>

{#snippet pipelineIdText()}
  <div class="flex min-h-8 min-w-0 items-center gap-2">
    <span class="shrink-0 font-medium">{t(jobsMessages.pipelineIdLabel)}</span>
    <CopyableText value={pipelineId} class="text-sm font-medium text-muted-foreground" />
  </div>
{/snippet}

<!-- A loader from the barrel. The id shows alone until it loads: the notice is advisory. -->
{#snippet pipelineIdLine()}
  {#await loadNoRunnersNotice()}
    {@render pipelineIdText()}
  {:then notice}
    <notice.default {hasPendingJobs}>
      {@render pipelineIdText()}
    </notice.default>
  {/await}
{/snippet}

{#snippet refreshAction()}
  <Tooltip>
    <TooltipTrigger>
      {#snippet child({ props })}
        <Button
          {...props}
          variant="outline"
          size="icon"
          onclick={onRefresh}
        >
          <RefreshCwIcon class="size-4" />
          <!-- A closed tooltip gives the button no name. -->
          <span class="sr-only">{t(jobsMessages.refresh)}</span>
        </Button>
      {/snippet}
    </TooltipTrigger>
    <TooltipContent>
      <p>{t(jobsMessages.refresh)}</p>
    </TooltipContent>
  </Tooltip>
{/snippet}

<FeatureHeader
  count={numberOfJobs}
  label={t(jobsMessages.job)}
  pluralLabel={t(jobsMessages.jobs)}
  newLabel={t(jobsMessages.run)}
  newIcon={PlayIcon}
  onNew={onRun ? () => void onRun() : undefined}
  canNew={canRun}
  newDeniedReason={t(jobsMessages.runDenied)}
  {canDelete}
  deleteDeniedReason={t(jobsMessages.deleteDenied)}
  underLabel={pipelineIdLine}
  pinnedActions={refreshAction}
  {...selection.headerProps}
/>
