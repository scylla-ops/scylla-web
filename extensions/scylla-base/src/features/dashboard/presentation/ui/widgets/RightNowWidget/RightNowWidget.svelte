<script lang="ts">
  import type { Snippet } from 'svelte';
  import ActivityIcon from '@lucide/svelte/icons/activity';
  import { isOffline } from '@scylla/core-sdk';
  import { ChartDot, ChartSegment, Widget, type LucideIcon, type WidgetSize } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { widgetMessages } from '@base/features/dashboard/presentation/messages/widgets.messages.ts';
  import { liveMessages as messages } from '@base/features/dashboard/presentation/messages/live.messages.ts';
  import {
    fitLiveRows,
    liveJobs,
    type JobPlace,
    type RunningRow,
    type WaitingRow,
  } from '@base/features/dashboard/presentation/presenters/widget-rows.presenter.ts';
  import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
  import { viewPermissionName } from '@base/features/dashboard/presentation/presenters/permission-name.presenter.ts';
  import { linkMessages } from '@base/features/dashboard/presentation/messages/links.messages.ts';
  import { jobLink, moreJobsLink } from '../widget-navigation.ts';
  import { createFittingRows } from '../parts/fitting-rows.state.svelte.ts';
  import WidgetBody from '../parts/WidgetBody.svelte';
  import WidgetLink from '../parts/WidgetLink.svelte';
  import LiveWaitingActions from './LiveWaitingActions.svelte';

  interface Props {
    widgets: DashboardWidgets;
    size?: WidgetSize;
    /** The controls of the edit mode, over the card. */
    editing?: Snippet;
    now?: () => number;
  }

  let { widgets, size = 'm', editing, now = Date.now }: Props = $props();

  const MAX_SMALL_ROWS = 4;
  /** The rows of `l` before the first measure. */
  const LARGE_ROWS = 3;
  const smallRows = createFittingRows({ height: 20, gap: 6 });
  const runningRows = createFittingRows({ height: 28, gap: 8, more: 16 });
  const waitingRows = createFittingRows({ height: 20, gap: 8, more: 16 });
  let largeRoom = $state(0);

  const runnerNames = $derived(new Map((widgets.runners.data ?? []).map(runner => [runner.id, runner.name])));
  const live = $derived(liveJobs(widgets.liveJobs, widgets.pipelines, now()));
  /** "Nothing runs now" is a fact about now: it does not come from old data. */
  const idle = $derived(live.running.length + live.waiting.length === 0);
  const large = $derived(
    largeRoom
      ? fitLiveRows(largeRoom, live.running.length, live.waiting.length)
      : { running: LARGE_ROWS, waiting: LARGE_ROWS },
  );

  /** What the time of a run compares with. */
  const against = (row: RunningRow) => (row.overrun ? ` · ${row.overrun}` : row.expected ? ` · ~${row.expected}` : '');

  const detail = (row: RunningRow) =>
    [
      row.runnerId ? runnerNames.get(row.runnerId) : undefined,
      row.step,
      row.attempt
        ? row.maxAttempts && row.maxAttempts > 1
          ? t(messages.attemptOf(row.attempt, row.maxAttempts))
          : t(messages.attempt(row.attempt))
        : undefined,
    ]
      .filter(Boolean)
      .join(' · ');

  const isRunning = (row: RunningRow | WaitingRow): row is RunningRow => 'elapsed' in row;
</script>

{#snippet counts()}
  <!-- One narrow column (a phone) has no room for the two on one line. -->
  <div class="flex min-h-7 flex-wrap items-center gap-x-2.5 whitespace-nowrap @max-3xl:h-8 @max-3xl:flex-col @max-3xl:flex-nowrap @max-3xl:items-start">
    <span class="flex items-center gap-1">
      <ChartDot tone="running" class="mr-0.5" />
      <span class="font-display text-base font-medium tabular-nums @max-3xl:text-xs">{live.running.length}</span>
      <span class="text-xs text-muted-foreground">{t(messages.running)}</span>
    </span>
    <span class="flex items-center gap-1">
      <ChartDot tone="queued" class="mr-0.5" />
      <span class="font-display text-base font-medium tabular-nums @max-3xl:text-xs">{live.waiting.length}</span>
      <span class="text-xs text-muted-foreground">{t(messages.waiting)}</span>
    </span>
  </div>
{/snippet}

{#snippet meter(row: RunningRow)}
  {#if row.progress !== null}
    <div class="flex h-1 w-full gap-0.5" aria-hidden="true">
      <ChartSegment tone="running" class="h-full rounded-full" style="flex: {row.progress} 1 0" />
      {#if row.progress < 1}
        <ChartSegment tone="muted" class="h-full rounded-full" style="flex: {1 - row.progress} 1 0" />
      {/if}
    </div>
  {/if}
{/snippet}

{#snippet section(label: string, hint: string)}
  <p class="flex items-center gap-2 text-xs text-muted-foreground">
    <span class="shrink-0">{label}</span>
    <span class="ml-auto truncate @max-md:hidden">{hint}</span>
  </p>
{/snippet}

<!-- The jobs that have no row. A widget never leaves out a job without a word: this line, or the
  two counts of the header when there is room for one row only. -->
{#snippet more(hidden: readonly JobPlace[])}
  {@const link = moreJobsLink(hidden)}
  <li class="flex h-4 items-center">
    <WidgetLink {link} class="text-xs whitespace-nowrap text-muted-foreground">
      {t(widgetMessages.moreRows(hidden.length))}
    </WidgetLink>
  </li>
{/snippet}

{#snippet aside()}
  <span class="@max-md:hidden">{t(messages.live)}</span>
{/snippet}

<Widget
  {size}
  {editing}
  title={t(widgetMessages.rightNow)}
  icon={ActivityIcon as LucideIcon}
  meta={size === 'xs' ? undefined : t(messages.live)}
  aside={size === 'xs' ? aside : undefined}
>
  <WidgetBody
    {size}
    retrySeconds={5}
    permission={viewPermissionName('jobs')}
    locked={!widgets.canReadJobs}
    loading={widgets.live.isPending}
    error={isLoadFailed(widgets.live) || (widgets.live.isError && idle)}
    offline={isOffline(widgets.live)}
    onRetry={() => void widgets.live.refetch()}
  >
    {#if size === 'xs'}
      <div data-part="right-now">{@render counts()}</div>
    {:else if size === 's'}
      {@const jobs = [...live.running, ...live.waiting]}
      {@const list = smallRows.cut(jobs, MAX_SMALL_ROWS)}
      <div data-part="right-now" class="flex min-h-0 flex-1 flex-col gap-2">
        {@render counts()}
        <div class="min-h-0 flex-1" {@attach smallRows.attach}>
          <ul class="flex flex-col gap-1.5">
            {#each list.shown as row (row.jobId)}
              <li class="flex h-5 min-w-0 items-center gap-1.5">
                <ChartDot tone={isRunning(row) ? 'running' : 'queued'} />
                <WidgetLink link={jobLink(row)} data-hint={t(linkMessages.openJob)} class="truncate text-sm font-medium">{row.pipelineName}</WidgetLink>
                <span class="ml-auto shrink-0 pl-2 text-xs text-muted-foreground tabular-nums">
                  {isRunning(row) ? row.elapsed : row.waited}
                </span>
              </li>
            {:else}
              <li class="text-xs text-muted-foreground">{t(messages.nothingRuns)}</li>
            {/each}
            {#if list.more > 0}{@render more(jobs.slice(list.shown.length))}{/if}
          </ul>
        </div>
      </div>
    {:else if size === 'm'}
      {@const running = runningRows.cut(live.running)}
      {@const waiting = waitingRows.cut(live.waiting)}
      <div data-part="right-now" class="flex min-h-0 flex-1 gap-4">
        <div class="flex min-w-0 flex-1 flex-col gap-2">
          {@render section(t(messages.runningSection(live.running.length)), t(messages.elapsedMedian))}
          <div class="min-h-0 flex-1" {@attach runningRows.attach}>
            <ul class="flex flex-col gap-2">
              {#each running.shown as row (row.jobId)}
                <li class="flex flex-col gap-1">
                  <p class="flex h-5 min-w-0 items-center gap-1.5">
                    <ChartDot tone="running" />
                    <WidgetLink link={jobLink(row)} data-hint={t(linkMessages.openJob)} class="truncate text-sm font-medium">{row.pipelineName}</WidgetLink>
                    <span class="ml-auto shrink-0 pl-2 text-xs text-muted-foreground tabular-nums">{row.elapsed}<span class="@max-5xl:hidden">{against(row)}</span></span>
                  </p>
                  {@render meter(row)}
                </li>
              {:else}
                <li class="text-xs text-muted-foreground">{t(messages.nothingRuns)}</li>
              {/each}
              {#if running.more > 0}{@render more(live.running.slice(running.shown.length))}{/if}
            </ul>
          </div>
        </div>
        <span class="w-px self-stretch bg-border" aria-hidden="true"></span>
        <div class="flex min-w-0 flex-1 flex-col gap-2">
          {@render section(t(messages.waitingSection(live.waiting.length)), t(messages.waits))}
          <div class="min-h-0 flex-1" {@attach waitingRows.attach}>
            <ul class="flex flex-col gap-2">
              {#each waiting.shown as row (row.jobId)}
                <li class="flex h-5 min-w-0 items-center gap-1.5">
                  <ChartDot tone="queued" />
                  <WidgetLink link={jobLink(row)} data-hint={t(linkMessages.openJob)} class="truncate text-sm font-medium">{row.pipelineName}</WidgetLink>
                  <!-- Half of a phone has room for the name and the time. -->
                  <span class="shrink-0 text-xs text-muted-foreground @max-md:hidden">
                    {t(row.reason === 'approval' ? messages.reasonApproval : messages.reasonRunner)}
                  </span>
                  <span class="ml-auto shrink-0 pl-2 text-xs text-muted-foreground tabular-nums">{row.waited}</span>
                </li>
              {:else}
                <li class="text-xs text-muted-foreground">{t(messages.nothingWaits)}</li>
              {/each}
              {#if waiting.more > 0}{@render more(live.waiting.slice(waiting.shown.length))}{/if}
            </ul>
          </div>
        </div>
      </div>
    {:else}
      <div data-part="right-now" class="flex min-h-0 flex-1 flex-col gap-4" bind:clientHeight={largeRoom}>
        <div class="flex flex-col gap-3">
          {@render section(t(messages.runningSection(live.running.length)), t(messages.elapsedMedianLong))}
          <ul class="flex flex-col gap-3">
            {#each live.running.slice(0, large.running) as row (row.jobId)}
              <li class="flex flex-col gap-1">
                <p class="flex h-5 min-w-0 items-center gap-1.5">
                  <ChartDot tone="running" />
                  <WidgetLink link={jobLink(row)} data-hint={t(linkMessages.openJob)} class="truncate text-sm font-medium">{row.pipelineName}</WidgetLink>
                  <span class="shrink-0 text-xs text-muted-foreground">{row.projectName}</span>
                  <span class="ml-auto shrink-0 pl-2 text-xs text-muted-foreground tabular-nums">{row.elapsed}<span class="@max-xl:hidden">{against(row)}</span></span>
                </p>
                <p class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                  <span class="shrink-0 font-mono">{row.shortId}</span>
                  <span class="truncate">{detail(row)}</span>
                </p>
                {@render meter(row)}
              </li>
            {:else}
              <li class="text-xs text-muted-foreground">{t(messages.nothingRuns)}</li>
            {/each}
            {#if live.running.length > large.running}{@render more(live.running.slice(large.running))}{/if}
          </ul>
        </div>
        <div class="flex flex-col gap-2">
          {@render section(t(messages.waitingSection(live.waiting.length)), t(messages.waits))}
          <ul class="flex flex-col gap-2">
            {#each live.waiting.slice(0, large.waiting) as row (row.jobId)}
              <li class="flex h-6 min-w-0 items-center gap-1.5">
                <ChartDot tone="queued" />
                <WidgetLink link={jobLink(row)} data-hint={t(linkMessages.openJob)} class="truncate text-sm font-medium">{row.pipelineName}</WidgetLink>
                <span class="shrink-0 text-xs text-muted-foreground">{row.projectName}</span>
                <span class="truncate text-xs text-muted-foreground">
                  {t(row.reason === 'approval' ? messages.waitsForApproval : messages.waitsForRunner)}
                </span>
                <span class="ml-auto shrink-0 pl-2 text-xs text-muted-foreground tabular-nums">{row.waited}</span>
                <LiveWaitingActions {row} />
              </li>
            {:else}
              <li class="text-xs text-muted-foreground">{t(messages.nothingWaits)}</li>
            {/each}
            {#if live.waiting.length > large.waiting}{@render more(live.waiting.slice(large.waiting))}{/if}
          </ul>
        </div>
      </div>
    {/if}
  </WidgetBody>
</Widget>
