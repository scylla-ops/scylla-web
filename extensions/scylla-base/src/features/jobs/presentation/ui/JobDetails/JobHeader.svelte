<script lang="ts">
  import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
  import InfoIcon from '@lucide/svelte/icons/info';
  import RotateCcwIcon from '@lucide/svelte/icons/rotate-ccw';
  import { Badge, Button, Skeleton } from '@scylla/ui/primitives';
  import { CopyableText, PageAction, PageHeader } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
  import JobStatus from '../jobs-table/JobStatus/JobStatus.svelte';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';
  import JobDetailsPanel from './JobDetailsPanel.svelte';
  import JobFacts from './JobFacts.svelte';

  interface Props {
    /** Absent: the job loads, or it did not load. */
    job?: JobEntity;
    loading?: boolean;
    onRerun?: () => void;
    isRerunning?: boolean;
  }

  let { job, loading = false, onRerun, isRerunning = false }: Props = $props();

  const panelId = $props.id();
  let detailsOpen = $state(false);
</script>

{#snippet badges()}
  {#if job}
    <!-- The key starts with its parts: the status has no motion of its own when the job comes. -->
    {#key job.id}
      <Badge variant="outline" class="h-7 max-w-full pr-0.5 font-mono">
        <CopyableText value={job.id} copyLabel={t(jobsMessages.copyJobId)} copyButtonClass="size-6" />
      </Badge>
      <div class="min-w-0">
        <JobStatus {job} />
      </div>
    {/key}
  {:else if loading}
    <!-- The badges of the id (28 px, for its button) and of the status (32 px): they wrap as the real ones. -->
    <Skeleton class="h-7 w-[303px] max-w-full rounded-full" />
    <Skeleton class="h-8 w-48 rounded-full" />
  {/if}
{/snippet}

{#snippet facts()}
  {#if job}
    <JobFacts {job} />
  {:else if loading}
    <div aria-hidden="true" class="flex h-5 items-center">
      <Skeleton class="h-4 w-64 max-w-full" />
    </div>
  {/if}
{/snippet}

{#snippet details()}
  {#if job}
    <Button
      variant="outline"
      aria-expanded={detailsOpen}
      aria-controls={panelId}
      onclick={() => (detailsOpen = !detailsOpen)}
    >
      <InfoIcon aria-hidden="true" />
      {t(jobsMessages.details)}
      <ChevronDownIcon
        aria-hidden="true"
        class={cn('transition-transform duration-200', detailsOpen && 'rotate-180')}
      />
    </Button>
  {:else if loading}
    <Skeleton class="h-8 w-[110px]" />
  {/if}
{/snippet}

{#snippet rerun()}
  {#if job && onRerun}
    <PageAction
      variant="outline"
      icon={RotateCcwIcon}
      label={t(jobsMessages.rerun)}
      onclick={onRerun}
      disabled={isRerunning}
    />
  {/if}
{/snippet}

<!-- The job in one block: who it is, its status, its facts on one line, and its details on demand. -->
<div class="flex shrink-0 flex-col gap-2">
  <PageHeader
    title={t(jobsMessages.job)}
    {badges}
    meta={job || loading ? facts : undefined}
    secondary={details}
    pinned={rerun}
  />

  {#if job && detailsOpen}
    <JobDetailsPanel id={panelId} {job} />
  {/if}
</div>
