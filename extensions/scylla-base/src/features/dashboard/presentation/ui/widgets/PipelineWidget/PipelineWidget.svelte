<script lang="ts">
  import type { Snippet } from 'svelte';
  import CheckIcon from '@lucide/svelte/icons/check';
  import CircleDashedIcon from '@lucide/svelte/icons/circle-dashed';
  import GitBranchIcon from '@lucide/svelte/icons/git-branch';
  import LoaderIcon from '@lucide/svelte/icons/loader';
  import PlayIcon from '@lucide/svelte/icons/play';
  import XIcon from '@lucide/svelte/icons/x';
  import { isOffline } from '@scylla/core-sdk';
  import { ChartDot, ChartSegment, Widget, WidgetHeaderLine, type LucideIcon, type WidgetSize } from '@scylla/ui';
  import { Badge, badgeVariants, Button } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { JobRunMark } from '@shared/presentation/ui';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { pipelineWidgetMessages as messages } from '@base/features/dashboard/presentation/messages/pipeline-widget.messages.ts';
  import { formatAge, NO_VALUE } from '@shared/utils/date-utils.ts';
  import { shortPeriod } from '@base/features/dashboard/presentation/presenters/view-figures.presenter.ts';
  import type { DashboardPeriodState } from '@base/features/dashboard/presentation/ui/dashboard-period.state.svelte.ts';
  import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
  import { linkMessages } from '@base/features/dashboard/presentation/messages/links.messages.ts';
  import { jobLink, jobMarkLink, pipelineJobsLink } from '../widget-navigation.ts';
  import WidgetBody from '../parts/WidgetBody.svelte';
  import WidgetLink from '../parts/WidgetLink.svelte';
  import { createPipelineWidget } from './pipeline-widget.state.svelte.ts';

  interface Props {
    widgets: DashboardWidgets;
    period: DashboardPeriodState;
    target?: string;
    size?: WidgetSize;
    editing?: Snippet;
  }

  let { widgets, period, target, size = 'm', editing }: Props = $props();

  const XS_RUNS = 10;
  const L_RUNS = 6;
  const OUTCOMES = {
    completed: messages.completed,
    failed: messages.failed,
    cancelled: messages.cancelled,
    orphaned: messages.orphaned,
  } as const;

  // The states of a job that runs or waits, as the server gives them.
  const LIVE = {
    running: messages.running,
    pending: messages.pending,
    awaiting_approval: messages.awaitingApproval,
  } as const;

  const view = createPipelineWidget(() => widgets, () => period, () => target);
  const summary = $derived(view.summary);
  const row = $derived(view.row);
  const last = $derived(view.lastRun);
  const live = $derived(view.liveRun);
  // The line of the run: the job that runs or waits now, else the last run that ended.
  const lineRun = $derived(live ?? last);
  const lastText = $derived(
    live
      ? t(messages.liveRun(live.shortId, t(LIVE[live.status as keyof typeof LIVE] ?? messages.pending), formatAge(live.at)))
      : last && last.status in OUTCOMES
        ? t(messages.lastRun(last.shortId, t(OUTCOMES[last.status as keyof typeof OUTCOMES]), formatAge(last.at)))
        : t(messages.noRun),
  );
  const onText = $derived(row ? [t(messages.onTrigger(row.trigger)), last?.branch].filter(Boolean).join(' · ') : '');
  const ICONS = { passed: CheckIcon, failed: XIcon, running: LoaderIcon } as const;
  const Icon = $derived(ICONS[view.tone as keyof typeof ICONS] ?? CircleDashedIcon);
</script>

{#snippet lead()}
  <Icon aria-hidden="true" class={cn('size-4 shrink-0', view.toneText)} />
  <WidgetLink link={pipelineJobsLink(summary)} data-hint={summary?.name} class="min-w-0 truncate font-display text-base leading-6 font-medium">
    {summary?.name}
  </WidgetLink>
{/snippet}

{#snippet header(meta: string, end: { aside?: Snippet; action?: Snippet })}
  <div class="shrink-0"><WidgetHeaderLine {lead} {meta} {...end} height="h-6" /></div>
{/snippet}

{#snippet project()}
  <Badge variant="outline" size="md">{summary?.projectName}</Badge>
{/snippet}

{#snippet runButton()}
  <Button variant="outline" size="xs" disabled={view.isRunning} data-hint={t(messages.runNow)} onclick={() => void view.run()}>
    <PlayIcon aria-hidden="true" />{t(messages.run)}
  </Button>
{/snippet}

{#snippet strip(className: string, count: number)}
  <span class={cn('flex gap-1', className)} role="group" aria-label={t(messages.lastRuns(count))}>
    {#each (row?.runs ?? []).slice(-count) as mark (mark.jobId)}
      <JobRunMark run={mark.run} duration={mark.seconds} class="h-full min-w-0 flex-1 rounded-[3px]" {...jobMarkLink(mark)}>
        <ChartSegment tone={mark.tone} class="size-full rounded-[3px]" />
      </JobRunMark>
    {/each}
  </span>
{/snippet}

{#snippet figure(value: string, label: string)}
  <div class="flex flex-col @max-3xl:nth-[4]:hidden @max-3xl:nth-[-n+2]:shrink-0">
    <span class="font-display text-2xl leading-9 font-medium whitespace-nowrap tabular-nums @max-3xl:text-xl @max-3xl:leading-7">{value}</span>
    <span class="text-xs text-muted-foreground @3xl:whitespace-nowrap">{label}</span>
  </div>
{/snippet}

{#snippet side()}
  <span class="flex h-[34px] w-[60px] items-end gap-0.5" role="group" aria-label={t(messages.lastRuns(XS_RUNS))}>
    {#each (row?.runs ?? []).slice(-XS_RUNS) as mark (mark.jobId)}
      <JobRunMark run={mark.run} duration={mark.seconds} class="h-3/5 min-w-0 flex-1 rounded-[1px]" {...jobMarkLink(mark)}>
        <ChartSegment tone={mark.tone} class="size-full rounded-[1px]" />
      </JobRunMark>
    {/each}
  </span>
{/snippet}

<Widget
  {size}
  {editing}
  bare
  title={summary?.name ?? t(messages.noTarget)}
  icon={GitBranchIcon as LucideIcon}
  side={size === 'xs' && row ? side : undefined}
>
  <WidgetBody
    {size}
    locked={!widgets.canReadPipelines}
    loading={!!target && view.summaries.isPending && widgets.canReadPipelines}
    error={isLoadFailed(view.summaries)}
    offline={isOffline(view.summaries)}
    onRetry={() => void view.summaries.refetch()}
    empty={!summary || !row}
    emptyTitle={view.gone ? t(messages.gone) : t(messages.noTarget)}
    emptyText={view.gone ? t(messages.goneText) : t(messages.noTargetText)}
  >
    {#if summary && row}
      {#if size === 'xs'}
        <div data-part="pipeline" class="flex min-w-0 flex-col gap-0.5">
          <span class="flex min-w-0 items-center gap-1.5">
            <Icon aria-hidden="true" class={cn('size-3.5 shrink-0', view.toneText)} />
            <WidgetLink link={pipelineJobsLink(summary)} data-hint={t(linkMessages.openJobs)} class="truncate text-sm font-medium">{summary.name}</WidgetLink>
          </span>
          <!-- The median goes away whole when it has no room. -->
          <span class="flex h-4 flex-wrap gap-x-1 overflow-clip text-xs text-muted-foreground">
            <span class="shrink-0">{row.rate}</span><span class="shrink-0">· {t(messages.medianOf(row.median))}</span>
          </span>
        </div>
      {:else if size === 's'}
        <div data-part="pipeline" class="flex min-h-0 flex-1 flex-col gap-2">
          {@render header('', { aside: project })}
          <WidgetLink link={lineRun ? view.jobLink(lineRun.id) : null} data-hint={t(linkMessages.openJob)} class="truncate text-xs text-muted-foreground @max-3xl:hidden">
            {lastText}
          </WidgetLink>
          <p class="mt-auto flex items-baseline gap-2">
            <span class="font-display text-3xl leading-10 font-medium tabular-nums">{row.rate}</span>
            <span class="truncate text-xs text-muted-foreground">{t(messages.successLastRuns(row.strip.length))}</span>
          </p>
          {@render strip('h-3', row.strip.length)}
          <p class="flex items-center gap-2 text-xs text-muted-foreground">
            <span class="truncate">{t(messages.medianOf(row.median))}</span>
            <span class="ml-auto truncate @max-3xl:hidden">{onText}</span>
          </p>
        </div>
      {:else}
        <div data-part="pipeline" class="flex min-h-0 flex-1 flex-col gap-3 @max-3xl:gap-2">
          {@render header(`${summary.projectName} · ${row.trigger}`, { action: view.canRun ? runButton : undefined })}
          <!-- One line: a figure or a node with no room goes away whole, thus the last row stays in the card. -->
          <div class="flex gap-x-10 @max-5xl:gap-x-5 @max-3xl:gap-4 @3xl:h-13 @3xl:flex-wrap @3xl:gap-y-4 @3xl:overflow-clip">
            {@render figure(row.rate, t(messages.success))}
            {@render figure(row.median, t(messages.median))}
            {@render figure(view.runs === null ? NO_VALUE : String(view.runs), t(messages.runsIn(shortPeriod(period.period))))}
            {@render figure(last ? formatAge(last.at) : NO_VALUE, t(messages.sinceLastRun))}
          </div>
          <div class="flex flex-col gap-1.5">
            <span class={cn('text-xs text-muted-foreground', size === 'm' && '@max-3xl:sr-only')}>{t(messages.lastRuns(row.strip.length))}</span>
            {@render strip('h-[18px]', row.strip.length)}
          </div>
          {#if view.stages.length > 0}
            <div class={cn('flex h-5.5 min-w-0 shrink-0 flex-wrap items-center gap-x-1.5 gap-y-4 overflow-clip [overflow-clip-margin:4px]', size === 'm' && '@max-3xl:hidden')}>
              <WidgetLink link={view.newestId ? view.jobLink(view.newestId) : null} data-hint={t(linkMessages.openJob)} class="font-mono text-xs text-muted-foreground">
                {view.newestShortId}
              </WidgetLink>
              {#each view.stages as stage (stage.id)}
                <WidgetLink
                  link={view.newestId ? view.jobLink(view.newestId, stage.id) : null}
                  data-hint={t(linkMessages.openNode(stage.id))}
                  class={cn(badgeVariants({ variant: 'outline', size: 'md' }), 'gap-1.5 hover:bg-muted')}
                >
                  <ChartDot tone={stage.tone} />{stage.id}
                </WidgetLink>
              {/each}
            </div>
          {/if}
          {#if size === 'l'}
            <div class="flex min-h-0 flex-col gap-1 border-t border-border pt-3">
              <span class="text-xs text-muted-foreground">{t(messages.recentRuns)}</span>
              {#each row.runs.slice(-L_RUNS).reverse() as run, index (index)}
                <p class="flex h-6 min-w-0 items-center gap-3 text-xs">
                  <ChartDot tone={run.tone} />
                  <WidgetLink link={jobLink(run)} data-hint={t(linkMessages.openJob)} class="w-20 shrink-0 font-mono">{run.shortId}</WidgetLink>
                  <span class="min-w-0 flex-1 truncate text-muted-foreground">{run.branch}</span>
                  <span class="w-16 shrink-0 text-right font-mono tabular-nums">{run.duration}</span>
                  <span class="w-14 shrink-0 text-right text-muted-foreground tabular-nums">{run.when}</span>
                </p>
              {/each}
            </div>
          {/if}
        </div>
      {/if}
    {/if}
  </WidgetBody>
</Widget>
