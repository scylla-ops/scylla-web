<script lang="ts">
  import { createQuery } from '@scylla/core-sdk';
  import { projectQueries } from '@base/features/project';
  import type { RunnerPage } from '../runner-page.state.svelte.ts';
  import RunnerConnectCard from '../RunnerConnectCard.svelte';
  import RunnerRecentJobsCard from '../RunnerRecentJobsCard.svelte';
  import RunnerStatsRow from '../RunnerStatsRow.svelte';
  import RunnerAccessSummary from './RunnerAccessSummary.svelte';
  import RunnerMachineSummary from './RunnerMachineSummary.svelte';
  import RunnerNowCard from './RunnerNowCard.svelte';
  import RunnerRecentActivity from './RunnerRecentActivity.svelte';

  interface Props {
    page: RunnerPage;
    /** The next step of a runner with no job. */
    emptyAction: { label: string; onSelect: () => void };
  }

  let { page, emptyAction }: Props = $props();

  const runner = $derived(page.runner!);
  const stats = $derived(page.stats);

  const projects = createQuery(() => projectQueries.lookup(page.workspaceId));
  const projectName = (id: string) =>
    projects.data?.items.find(project => project.id === id)?.name ?? '';
</script>

<!-- The main facts on the left, the details of the runner on the right: on a phone, one column. -->
<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
  <div class="flex min-w-0 flex-col gap-4">
    {#if page.never && page.canNewCode}
      <RunnerConnectCard onConnect={page.connect} />
    {:else if !page.never}
      <RunnerNowCard {runner} jobs={page.recentJobs} {projectName} />
    {/if}
    {#if page.canReadStats && stats.level !== 'none'}
      <RunnerStatsRow
        stats={stats.stats}
        lastRunAt={page.recentJobs?.[0]?.createdAt}
        period={stats.period}
        today={stats.today}
      />
    {/if}
    {#if page.canReadJobs}
      <RunnerRecentJobsCard
        jobs={page.recentJobs}
        failure={page.recentJobsFailure}
        {projectName}
        onAll={() => page.tab.select('jobs')}
        {emptyAction}
      />
    {/if}
  </div>
  <aside class="flex min-w-0 flex-col gap-4">
    <RunnerMachineSummary {runner} onDetails={() => page.tab.select('machine')} />
    <RunnerAccessSummary
      {runner}
      access={page.access}
      failure={page.accessFailure}
      canReadAccess={page.canReadAccess}
      workspaceName={page.workspaceName}
      onManage={() => page.tab.select('settings')}
    />
    {#if page.canReadStats && stats.timeline?.stats}
      <RunnerRecentActivity
        stats={stats.timeline.stats}
        today={stats.today}
        joined={stats.joined}
        disabled={stats.disabled}
        onOpen={() => page.tab.select('activity')}
      />
    {/if}
  </aside>
</div>
