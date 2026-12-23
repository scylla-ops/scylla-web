<script lang="ts">
  import ListChecksIcon from '@lucide/svelte/icons/list-checks';
  import { createQuery } from '@scylla/core-sdk';
  import {
    enter,
    ErrorState,
    ListSkeleton,
    SearchField,
    SegmentedControl,
    StableLabel,
    unfold,
  } from '@scylla/ui';
  import { Button, Card, CardContent } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { ScyllaError } from '@shared/utils/scylla-error.ts';
  import { projectQueries } from '@base/features/project';
  import type { RunnerStats } from '@base/features/apps/domain/structs/runner-stats.struct.ts';
  import { jobFilterChoices } from '@base/features/apps/presentation/presenters/runner-jobs.presenter.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import RunnerJobRow from '../RunnerJobRow.svelte';
  import { createRunnerJobs, JOBS_STEP } from './runner-jobs.state.svelte.ts';

  interface Props {
    workspaceId: string;
    appId: string;
    /** The days since the runner joined, for the counts of the filter. */
    stats: RunnerStats | undefined;
    /** The jobs that run now. */
    running: number;
    /** The next step of a runner with no job. */
    emptyAction?: { label: string; onSelect: () => void };
  }

  let { workspaceId, appId, stats, running, emptyAction }: Props = $props();

  const jobs = createRunnerJobs(() => ({ workspaceId, appId, enabled: true }));
  const projects = createQuery(() => projectQueries.lookup(workspaceId));
  const projectName = (id: string) =>
    projects.data?.items.find(project => project.id === id)?.name ?? '';
  const errorMessage = $derived(
    jobs.error instanceof ScyllaError ? jobs.error.userMessage() : t(messages.jobsLoadError),
  );
  const choices = $derived(jobFilterChoices(stats?.outcomes, running));

  const SEARCH_ID = 'runner-jobs-search';
  /** "Clear the filters" of the empty list gives the focus back to the search field. */
  const clearFilters = () => {
    jobs.clear();
    document.getElementById(SEARCH_ID)?.focus();
  };
</script>

{#snippet loadError()}
  <ErrorState
    size="compact"
    message={errorMessage}
    onRetry={jobs.retry}
    retrying={jobs.retrying}
  />
{/snippet}

<!-- The search and the filter on one line, the list under them, "Show 10 more" at its end. -->
<Card class="gap-4">
  <CardContent class="flex flex-col gap-4">
    <div class="flex flex-wrap items-center gap-3">
      <SearchField
        id={SEARCH_ID}
        size="sm"
        class="sm:w-72"
        value={jobs.text}
        onInput={jobs.setText}
        placeholder={t(messages.searchHint)}
        label={t(messages.searchJobs)}
      />
      <SegmentedControl
        size="sm"
        value={jobs.filter}
        options={choices}
        onChange={jobs.setFilter}
        aria-label={t(messages.jobFilter)}
        class="max-w-full flex-wrap max-sm:w-full max-sm:justify-center max-sm:rounded-2xl"
      />
    </div>

    {#if jobs.failed}
      {@render loadError()}
    {:else if jobs.jobs === undefined}
      <ListSkeleton rows={4} rowClass="h-9 w-full" />
    {:else if jobs.jobs.length === 0}
      <div
        class="flex min-h-36 flex-col items-center justify-center gap-3 text-center"
        in:enter
      >
        <span
          class="flex size-10 items-center justify-center rounded-full bg-muted text-primary"
          aria-hidden="true"
        >
          <ListChecksIcon class="size-5" />
        </span>
        <p class="text-sm text-muted-foreground">
          {t(jobs.filtered ? messages.noJobMatch : messages.noJob)}
        </p>
        {#if jobs.filtered}
          <Button variant="outline" size="sm" onclick={clearFilters}>
            {t(messages.clearFilters)}
          </Button>
        {:else if emptyAction}
          <Button variant="outline" size="sm" onclick={emptyAction.onSelect}>
            {emptyAction.label}
          </Button>
        {/if}
      </div>
    {:else}
      <ul
        class={cn('flex flex-col gap-1 transition-opacity', jobs.loading && 'opacity-60')}
        in:enter
      >
        {#each jobs.jobs as job, index (job.id)}
          <RunnerJobRow
            {job}
            projectName={projectName(job.projectId)}
            withDuration
            unfolds={jobs.isAdded(index)}
          />
        {/each}
      </ul>
      {#if jobs.more || jobs.moreFailed}
        <!-- The error takes the place of the button, under the jobs that stay. What goes has the time
             and the curve of the jobs that come (`unfold`), so the card moves one time. -->
        <div out:unfold>
          {#if jobs.moreFailed}
            <div in:unfold out:unfold>{@render loadError()}</div>
          {:else}
            <div class="flex justify-center" in:unfold out:unfold>
              <Button variant="outline" size="sm" onclick={jobs.showMore} disabled={jobs.loading}>
                <StableLabel
                  text={t(messages.showMore(JOBS_STEP))}
                  reserve={[]}
                  busy={jobs.loading}
                />
              </Button>
            </div>
          {/if}
        </div>
      {/if}
    {/if}
  </CardContent>
</Card>
