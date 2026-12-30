<script lang="ts">
  import type { Snippet } from 'svelte';
  import ArrowRightIcon from '@lucide/svelte/icons/arrow-right';
  import ServerIcon from '@lucide/svelte/icons/server';
  import { isOffline } from '@scylla/core-sdk';
  import { ChartDataButton, ChartSegment, ChartSlot, Widget, WidgetHeaderLine, type LucideIcon, type WidgetSize } from '@scylla/ui';
  import { Badge, Button } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { JobRunMark } from '@shared/presentation/ui';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { runnerWidgetMessages as messages } from '@base/features/dashboard/presentation/messages/runner-widget.messages.ts';
  import { formatAge, NO_VALUE } from '@shared/utils/date-utils.ts';
  import { periodMeta } from '@base/features/dashboard/presentation/presenters/job-figures.presenter.ts';
  import { loadText } from '@base/features/dashboard/presentation/presenters/runner-widget.presenter.ts';
  import type { DashboardPeriodState } from '@base/features/dashboard/presentation/ui/dashboard-period.state.svelte.ts';
  import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
  import { linkMessages } from '@base/features/dashboard/presentation/messages/links.messages.ts';
  import { runnerLink, jobLink, jobMarkLink } from '../widget-navigation.ts';
  import { loadData } from '@base/features/dashboard/presentation/presenters/chart-data.presenter.ts';
  import WidgetBody from '../parts/WidgetBody.svelte';
  import WidgetLink from '../parts/WidgetLink.svelte';
  import { createRunnerWidget } from './runner-widget.state.svelte.ts';
  import LoadBars from './LoadBars.svelte';

  interface Props {
    widgets: DashboardWidgets;
    period: DashboardPeriodState;
    target?: string;
    size?: WidgetSize;
    editing?: Snippet;
  }

  let { widgets, period, target, size = 's', editing }: Props = $props();

  const HOT_CPU = 70;

  const view = createRunnerWidget(() => widgets, () => period, () => target);
  const runner = $derived(view.runner);
  const cpuBars = $derived(view.bars.map(bar => bar.cpu));
  const ramBars = $derived(view.bars.map(bar => bar.ram));
  const chartData = $derived(
    (size === 'm' || size === 'l') && view.bars.length > 0 ? loadData(view.bars, period.timeZone ?? 'UTC') : undefined,
  );
  const seen = $derived(
    runner?.connected ? t(messages.seenNow) : runner?.lastSeenAt ? t(messages.offlineFor(formatAge(runner.lastSeenAt))) : '',
  );
</script>

<!-- Two shapes, not only two colors: a full dot, and a ring for a runner that is offline. -->
{#snippet dot()}
  <span
    role="img"
    aria-label={t(runner?.connected ? messages.online : messages.offline)}
    class={cn('size-2 shrink-0 rounded-full', runner?.connected ? 'bg-status-passed' : 'border-[1.5px] border-muted-foreground')}
    data-hint={t(runner?.connected ? messages.online : messages.offline)}
  ></span>
{/snippet}

{#snippet lead()}
  {@render dot()}
  <WidgetLink link={runner ? runnerLink(runner.id) : null} data-hint={runner?.name} class="min-w-0 truncate font-display text-base leading-5 font-medium">
    {runner?.name}
  </WidgetLink>
{/snippet}

{#snippet state()}
  <Badge variant="tint" tone={runner?.connected ? 'success' : 'muted'} size="md">
    {runner?.connected ? t(messages.online) : t(messages.offline)}
  </Badge>
{/snippet}

{#snippet slots()}
  <span class="flex shrink-0 gap-[3px]" aria-hidden="true">
    {#each view.slots.slice(0, 8) as slot, index (index)}<ChartSlot state={slot} />{/each}
  </span>
{/snippet}

{#snippet chips()}
  <span class="flex flex-wrap gap-1.5">
    {#each view.facts as fact (fact)}<Badge variant="secondary" size="md">{fact}</Badge>{/each}
  </span>
{/snippet}

{#snippet header(meta: string, end: { aside?: Snippet; action?: Snippet })}
  <div class="shrink-0"><WidgetHeaderLine {lead} {meta} {...end} height="h-6" /></div>
{/snippet}

{#snippet actions()}
  {#if runner && chartData}<ChartDataButton title={runner.name} data={chartData} />{/if}
  {#if size === 'l'}{@render open()}{/if}
{/snippet}

{#snippet open()}
  {#if runner}
    <Button variant="ghost" size="xs" class="text-primary" href={runnerLink(runner.id).href}>
      {t(messages.openRunner)}<ArrowRightIcon aria-hidden="true" />
    </Button>
  {/if}
{/snippet}

{#snippet meter(label: string, value: number | null, warn: boolean)}
  <div class="flex flex-col gap-1.5">
    <p class="flex items-center text-xs text-muted-foreground">
      <span>{label}</span><span class="ml-auto font-mono text-foreground tabular-nums">{loadText(value)}</span>
    </p>
    <span class="flex h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
      {#if value !== null}<ChartSegment tone={warn ? 'warning' : 'passed'} class="h-full rounded-full" style="width: {value}%" />{/if}
    </span>
  </div>
{/snippet}

{#snippet figure(value: string, label: string)}
  <div class="flex flex-col">
    <span class="font-display text-2xl leading-9 font-medium tabular-nums">{value}</span>
    <span class="text-xs text-muted-foreground">{label}</span>
  </div>
{/snippet}

{#snippet strip(label: string)}
  <span class="flex min-w-0 items-center gap-2">
    <span class="shrink-0 text-xs text-muted-foreground">{label}</span>
    <span class="flex h-4 gap-0.5" role="group" aria-label={label}>
      {#each view.recent as mark (mark.jobId)}
        <JobRunMark run={mark.run} duration={mark.seconds} class="h-full w-[7px] rounded-[2px]" {...jobMarkLink(mark)}>
          <ChartSegment tone={mark.tone} class="size-full rounded-[2px]" />
        </JobRunMark>
      {/each}
    </span>
  </span>
{/snippet}

<Widget
  {size}
  {editing}
  bare
  title={runner?.name ?? t(messages.noTarget)}
  icon={ServerIcon as LucideIcon}
  side={size === 'xs' && runner ? slots : undefined}
>
  <WidgetBody
    {size}
    locked={!widgets.canReadRunners}
    loading={!!target && widgets.runners.isPending && widgets.canReadRunners}
    error={isLoadFailed(widgets.runners)}
    offline={isOffline(widgets.runners)}
    onRetry={() => void widgets.runners.refetch()}
    empty={!runner}
    emptyTitle={view.gone ? t(messages.gone) : t(messages.noTarget)}
    emptyText={view.gone ? t(messages.goneText) : t(messages.noTargetText)}
  >
    {#if runner}
      {#if size === 'xs'}
        <div data-part="runner" class="flex min-w-0 flex-col gap-0.5">
          <span class="flex min-w-0 items-center gap-2">
            {@render dot()}
            <WidgetLink link={runnerLink(runner.id)} data-hint={t(linkMessages.openRunner)} class="truncate font-mono text-sm">{runner.name}</WidgetLink>
          </span>
          <!-- A runner that is offline says it first: it has no job. "seen now" goes away with no room. -->
          <span class="flex h-4 flex-wrap gap-x-1 overflow-clip pl-4 text-xs text-muted-foreground">
            {#if runner.connected}<span class="shrink-0">{t(messages.jobsOf(view.busy, view.slots.length))}</span><span class="shrink-0">· {seen}</span>
            {:else}<span class="truncate">{seen || t(messages.offline)}</span>{/if}
          </span>
        </div>
      {:else if size === 's'}
        <div data-part="runner" class="flex min-h-0 flex-1 flex-col gap-3 @max-3xl:gap-2">
          {@render header('', { aside: state })}
          <p class="truncate font-mono text-xs text-muted-foreground @max-3xl:hidden">{view.facts.join(' · ')}</p>
          <div class="mt-auto flex flex-col gap-3 @max-3xl:gap-2">
            {@render meter(t(messages.cpu), view.load.cpu, (view.load.cpu ?? 0) >= HOT_CPU)}
            {@render meter(t(messages.ram), view.load.ram, false)}
          </div>
          <p class="flex min-w-0 items-center gap-2 text-xs">
            {@render slots()}
            <span class="shrink-0 text-muted-foreground @max-3xl:shrink @max-3xl:truncate">
              {runner.connected ? t(messages.jobsOf(view.busy, view.slots.length)) : seen || t(messages.offline)}
            </span>
            {#if view.running[0]}
              <WidgetLink link={jobLink(view.running[0])} data-hint={t(linkMessages.openJob)} class="ml-auto truncate font-medium @max-3xl:hidden">
                {view.running[0].pipelineName}
              </WidgetLink>
            {/if}
          </p>
        </div>
      {:else if size === 'm'}
        <div data-part="runner" class="flex min-h-0 flex-1 flex-col gap-3">
          {@render header(view.facts.join(' · '), { aside: state, action: chartData ? actions : undefined })}
          <div class="flex min-h-0 flex-1 gap-6">
            <div class="flex w-[148px] shrink-0 flex-col gap-1.5">
              <span class="text-xs text-muted-foreground">{t(messages.running)}</span>
              {#each view.running.slice(0, 2) as job (job.jobId)}
                <WidgetLink link={jobLink(job)} data-hint={t(linkMessages.openJob)} class="truncate text-sm font-medium">{job.pipelineName}</WidgetLink>
              {:else}
                <span class="text-sm text-muted-foreground">{t(messages.nothingRuns)}</span>
              {/each}
              <span class="mt-1 flex items-center gap-2 text-xs whitespace-nowrap text-muted-foreground">{@render slots()}{t(messages.slotsOf(view.busy, view.slots.length))}</span>
              <span class="mt-auto @max-3xl:hidden">{@render chips()}</span>
            </div>
            <div class="flex min-w-0 flex-1 flex-col gap-3">
              <LoadBars class="flex-1" label={t(messages.cpuDay)} value={view.load.cpu} bars={cpuBars} tone="passed" />
              <LoadBars class="flex-1" label={t(messages.ramDay)} value={view.load.ram} bars={ramBars} tone="canceled" />
            </div>
          </div>
        </div>
      {:else}
        <div data-part="runner" class="flex min-h-0 flex-1 flex-col gap-3">
          {@render header(view.facts.join(' · '), { action: actions })}
          <div class="flex gap-10">
            {@render figure(view.figures ? String(view.figures.jobs) : NO_VALUE, t(messages.jobsIn(periodMeta(period.period))))}
            {@render figure(view.figures?.success ?? NO_VALUE, t(messages.success))}
            {@render figure(view.figures?.median ?? NO_VALUE, t(messages.median))}
            {@render figure(view.figures?.p95 ?? NO_VALUE, t(messages.p95))}
          </div>
          <div class="flex flex-col gap-1.5">
            <span class="text-xs text-muted-foreground">{t(messages.nowRunning(view.busy, view.slots.length))}</span>
            {#each view.running.slice(0, 2) as job (job.jobId)}
              <div class="flex h-9 min-w-0 items-center gap-3">
                <span class="flex min-w-0 flex-1 flex-col">
                  <WidgetLink link={jobLink(job)} data-hint={t(linkMessages.openJob)} class="truncate text-sm font-medium">{job.pipelineName}</WidgetLink>
                  {#if job.step}
                    <span class="truncate font-mono text-xs text-muted-foreground">{t(messages.attempt(job.step, job.attempt ?? 1, job.maxAttempts ?? 1))}</span>
                  {/if}
                </span>
                <span class="flex h-1.5 w-40 shrink-0 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  {#if job.progress !== null}<ChartSegment tone="warning" class="h-full rounded-full" style="width: {job.progress * 100}%" />{/if}
                </span>
                <span class="w-14 shrink-0 text-right font-mono text-xs tabular-nums">{job.elapsed}</span>
              </div>
            {:else}
              <span class="text-sm text-muted-foreground">{t(messages.nothingRuns)}</span>
            {/each}
          </div>
          <div class="flex min-h-0 flex-1 gap-6 border-t border-border pt-3">
            <LoadBars class="flex-1" label={t(messages.cpuDay)} value={view.load.cpu} bars={cpuBars} tone="passed" />
            <LoadBars class="flex-1" label={t(messages.ramDay)} value={view.load.ram} bars={ramBars} tone="canceled" />
          </div>
          <div class="flex items-center gap-3">
            {@render strip(t(messages.recentJobs))}
            <span class="ml-auto">{@render chips()}</span>
          </div>
        </div>
      {/if}
    {/if}
  </WidgetBody>
</Widget>
