<script lang="ts">
  import type { Snippet } from 'svelte';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import ServerIcon from '@lucide/svelte/icons/server';
  import { scyllaNavigate } from '@platform/context';
  import { isOffline } from '@scylla/core-sdk';
  import { ChartSegment, ChartSlot, Widget, type LucideIcon, type WidgetSize } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import { runnerProfile, type AppEntity } from '@base/features/apps';
  import { IdentityAvatar } from '@shared/presentation/ui';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { capacityMessages as messages } from '@base/features/dashboard/presentation/messages/capacity.messages.ts';
  import { durationText } from '@base/features/dashboard/presentation/presenters/job-figures.presenter.ts';
  import { capacityOf } from '@base/features/dashboard/presentation/presenters/view-figures.presenter.ts';
  import { loadText } from '@base/features/dashboard/presentation/presenters/runner-widget.presenter.ts';
  import { formatAge, NO_VALUE } from '@shared/utils/date-utils.ts';
  import { clockIn } from '@base/features/dashboard/presentation/presenters/zoned-day.presenter.ts';
  import { widgetMessages } from '@base/features/dashboard/presentation/messages/widgets.messages.ts';
  import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
  import { viewPermissionName } from '@base/features/dashboard/presentation/presenters/permission-name.presenter.ts';
  import { linkMessages } from '@base/features/dashboard/presentation/messages/links.messages.ts';
  import { runnerLink, runnersLink, newRunnerLink } from '../widget-navigation.ts';
  import WidgetBody from '../parts/WidgetBody.svelte';
  import WidgetLink from '../parts/WidgetLink.svelte';
  import { createFittingRows } from '../parts/fitting-rows.state.svelte.ts';

  interface Props {
    widgets: DashboardWidgets;
    size?: WidgetSize;
    timeZone?: string;
    /** The controls of the edit mode, over the card. */
    editing?: Snippet;
  }

  let { widgets, size = 's', timeZone = 'UTC', editing }: Props = $props();

  const XS_SLOTS = 8;
  const S_ROWS = 4;
  const HOT_CPU = 70;
  const BYTES_IN_MB = 1024 * 1024;

  const runners = $derived(
    (widgets.runners.data ?? [])
      .filter(runner => !runner.disabledAt)
      .sort((a, b) => Number(b.connected) - Number(a.connected) || a.name.localeCompare(b.name)),
  );
  const capacity = $derived(capacityOf(runners));
  const usage = $derived(widgets.slotUsage.data);
  const hot = $derived(Math.max(1, (usage?.capacity ?? capacity.slots) - 1));
  const highest = $derived(Math.max(1, usage?.capacity ?? 0, ...(usage?.buckets ?? []).map(item => item.average)));
  const wait = $derived(widgets.stats.data?.totals.p50Queue ?? null);
  const addRunner = $derived(newRunnerLink());

  const slotsOf = (runner: AppEntity): ('busy' | 'free' | 'offline')[] => {
    const slots = Math.max(1, runner.host?.capacity ?? 1);
    const busy = runner.connected ? Math.min(slots, runner.runningJobs) : 0;
    return Array.from({ length: runner.connected ? slots : 1 }, (_, index) =>
      !runner.connected ? 'offline' : index < busy ? 'busy' : 'free',
    );
  };

  /** The facts of the machine, the most useful one first. */
  const hostFacts = (runner: AppEntity): string[] => {
    const host = runner.host;
    if (!host) return [];
    const last = host.containerRuntime
      ? host.cpuCount
        ? t(messages.cpuCount(host.cpuCount))
        : ''
      : t(messages.noRuntime);
    return [host.os, host.arch, last].filter(Boolean);
  };

  const cpu = (runner: AppEntity) => (runner.connected && runner.lastSample ? Math.round(runner.lastSample.cpuPercent) : null);
  const ram = (runner: AppEntity) =>
    runner.connected && runner.lastSample && runner.host?.totalMemoryMb
      ? Math.round((runner.lastSample.memoryUsedBytes / (runner.host.totalMemoryMb * BYTES_IN_MB)) * 100)
      : null;

  const rows = createFittingRows({ height: 18, gap: 6 });
  const tableRows = createFittingRows({ height: 24, gap: 0, header: 24 });
  const MIN_ROWS_WITH_MORE = 3;
  /** The runners of a list with room for `fit` rows. When some stay out, the last row tells how many. */
  const listed = (fit: number): { shown: AppEntity[]; more: number } => {
    const cut = fit < runners.length && fit >= MIN_ROWS_WITH_MORE;
    const shown = runners.slice(0, cut ? fit - 1 : fit);
    return { shown, more: cut ? runners.length - shown.length : 0 };
  };

  const hourLabels = $derived.by(() => {
    const buckets = usage?.buckets ?? [];
    if (buckets.length < 2) return [];
    const step = Math.floor((buckets.length - 1) / 4);
    return [0, step, step * 2, step * 3].map(index => clockIn(new Date(buckets[index].start), timeZone)).concat(t(widgetMessages.now));
  });
</script>

{#snippet runnerIcon(runner: AppEntity)}
  <span class="flex size-4 shrink-0 items-center justify-center" aria-hidden="true">
    <IdentityAvatar profile={runnerProfile(runner)} kind="runner" online={runner.connected} size={16} />
  </span>
{/snippet}

{#snippet meter(value: number | null, warn: boolean)}
  {#if value === null}
    <span class="ml-auto text-muted-foreground">{NO_VALUE}</span>
  {:else}
    <span class="flex h-1 w-12 shrink-0 overflow-hidden rounded-full bg-muted @max-md:hidden" aria-hidden="true">
      <ChartSegment tone={warn ? 'warning' : 'passed'} class="h-full rounded-full" style="width: {Math.min(100, value)}%" />
    </span>
    <span class="ml-auto tabular-nums">{loadText(value)}</span>
  {/if}
{/snippet}

{#snippet moreLink(count: number)}
  <WidgetLink link={runnersLink()} data-hint={t(linkMessages.openRunners)} class="text-xs text-muted-foreground">
    {t(messages.moreRunners(count))}
  </WidgetLink>
{/snippet}

{#snippet table()}
  {@const list = listed(tableRows.of(runners.length))}
  <Table density="compact" data-part="capacity-table" class="table-fixed text-xs">
    <TableHeader>
      <TableRow>
        <TableHead class="w-6 pb-2"><span class="sr-only">{t(messages.runner)}</span></TableHead>
        <TableHead class="pb-2">{t(messages.runner)}</TableHead>
        <TableHead class="w-[78px] pb-2 @max-md:w-[70px]">{t(messages.slots)}</TableHead>
        <TableHead class="w-[92px] pb-2 @max-md:w-12">{t(messages.cpu)}</TableHead>
        <TableHead class="w-[84px] pb-2 @max-md:w-10">{t(messages.ram)}</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {#each list.shown as runner (runner.id)}
        <TableRow class="h-6">
          <TableCell>{@render runnerIcon(runner)}</TableCell>
          <TableCell class="pr-2">
            <!-- A fact is whole or absent: with no room, it wraps to a line that the clip hides. -->
            <span class="flex h-5 min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-4 overflow-clip [overflow-clip-margin:4px] @max-md:flex-nowrap">
              <WidgetLink link={runnerLink(runner.id)} data-hint={t(linkMessages.openRunner)} class={cn('max-w-full truncate font-mono text-sm', !runner.connected && 'text-muted-foreground')}>
                {runner.name}
              </WidgetLink>
              {#each runner.connected ? hostFacts(runner) : [t(messages.offlineFor(formatAge(runner.lastSeenAt)))] as fact, index (index)}
                <span class="whitespace-nowrap text-muted-foreground @max-md:hidden">{index > 0 ? `· ${fact}` : fact}</span>
              {/each}
            </span>
          </TableCell>
          <TableCell>
            <span class="flex gap-[3px]">
              {#each slotsOf(runner).slice(0, 4) as state, index (index)}<ChartSlot {state} />{/each}
            </span>
          </TableCell>
          <TableCell><span class="flex items-center gap-1.5 pr-2">{@render meter(cpu(runner), (cpu(runner) ?? 0) >= HOT_CPU)}</span></TableCell>
          <TableCell><span class="flex items-center gap-1.5">{@render meter(ram(runner), false)}</span></TableCell>
        </TableRow>
      {/each}
      {#if list.more > 0}
        <TableRow class="h-6">
          <TableCell></TableCell>
          <TableCell colspan={4}>{@render moreLink(list.more)}</TableCell>
        </TableRow>
      {/if}
    </TableBody>
  </Table>
{/snippet}

{#snippet aside()}
  {#if capacity.total > 0}
    {#if size === 'xs'}
      {t(messages.runnersOf(capacity.online, capacity.total))}
    {:else}
      {t(messages.onlineOf(capacity.online, capacity.total))}
    {/if}
  {/if}
{/snippet}

{#snippet action()}
  <WidgetLink link={runnersLink()} data-hint={t(linkMessages.openRunners)} class="text-muted-foreground">
    {t(messages.onlineOf(capacity.online, capacity.total))}
  </WidgetLink>
{/snippet}

<Widget
  {size}
  {editing}
  title={t(messages.title)}
  icon={ServerIcon as LucideIcon}
  meta={size === 'xs' ? undefined : t(messages.runners)}
  aside={size === 'xs' || size === 's' ? aside : undefined}
  action={(size === 'm' || size === 'l') && capacity.total > 0 ? action : undefined}
>
  <WidgetBody
    {size}
    retrySeconds={15}
    permission={viewPermissionName('agents')}
    locked={!widgets.canReadRunners}
    loading={widgets.runners.isPending && widgets.canReadRunners}
    error={isLoadFailed(widgets.runners)}
    offline={isOffline(widgets.runners)}
    onRetry={() => void widgets.runners.refetch()}
    empty={capacity.total === 0}
    emptyTitle={t(messages.noRunner)}
    emptyAction={addRunner
      ? { label: addRunner.label, icon: PlusIcon, onSelect: () => scyllaNavigate.navigate(addRunner.href) }
      : undefined}
  >
    {#if size === 'xs'}
      <div data-part="capacity" class="flex h-7 min-w-0 items-center gap-1.5">
        <WidgetLink link={runnersLink()} data-hint={t(linkMessages.openRunners)} class="font-display text-xl font-medium tabular-nums">
          {capacity.busy}/{capacity.slots}
        </WidgetLink>
        <span class="shrink-0 text-xs whitespace-nowrap text-muted-foreground @max-lg:sr-only">{t(messages.slotsBusy)}</span>
        {#if capacity.online === 0}
          <span class="ml-auto truncate text-xs font-medium @min-lg:hidden">{t(messages.offline)}</span>
        {/if}
        <!-- The slots with no room go away whole. -->
        <span class="ml-auto flex h-3.5 min-w-0 flex-wrap gap-[3px] overflow-hidden" aria-hidden="true">
          {#each capacity.states.filter(state => state !== 'offline').slice(0, XS_SLOTS) as state, index (index)}
            <ChartSlot {state} />
          {/each}
        </span>
      </div>
    {:else if size === 's'}
      {@const list = listed(rows.of(Math.min(S_ROWS, runners.length)))}
      <div data-part="capacity" class="flex min-h-0 flex-1 flex-col gap-3 @max-3xl:gap-2">
        <p class="flex min-w-0 items-baseline gap-1.5">
          <WidgetLink link={runnersLink()} data-hint={t(linkMessages.openRunners)} class="font-display text-3xl leading-10 font-medium tabular-nums @max-3xl:text-2xl @max-3xl:leading-8">
            {capacity.busy}
          </WidgetLink>
          <span class="truncate text-sm text-muted-foreground @max-3xl:text-xs">
            {t(capacity.busy === 1 ? messages.oneOfSlotsBusy(capacity.slots) : messages.ofSlotsBusy(capacity.slots))}
          </span>
        </p>
        <div class="min-h-0 flex-1" {@attach rows.attach}>
          <ul class="flex flex-col gap-1.5">
            {#each list.shown as runner (runner.id)}
              <li class="flex h-[18px] min-w-0 items-center gap-2">
                {@render runnerIcon(runner)}
                <WidgetLink link={runnerLink(runner.id)} data-hint={t(linkMessages.openRunner)} class={cn('truncate font-mono text-sm', !runner.connected && 'text-muted-foreground')}>
                  {runner.name}
                </WidgetLink>
                <span class="ml-auto flex shrink-0 gap-[3px]">
                  {#each slotsOf(runner).slice(0, 4) as state, index (index)}<ChartSlot {state} />{/each}
                </span>
              </li>
            {/each}
            {#if list.more > 0}
              <li class="flex h-[18px] items-center pl-6">{@render moreLink(list.more)}</li>
            {/if}
          </ul>
        </div>
      </div>
    {:else if size === 'm'}
      <div data-part="capacity" class="min-h-0 flex-1" {@attach tableRows.attach}>{@render table()}</div>
    {:else}
      <div data-part="capacity" class="flex min-h-0 flex-1 flex-col gap-4">
        <dl class="flex gap-8">
          <div class="flex flex-col">
            <dd class="font-display text-xl leading-7 font-medium whitespace-nowrap tabular-nums">{capacity.busy} / {capacity.slots}</dd>
            <dt class="text-xs text-muted-foreground">{t(messages.slotsBusy)}</dt>
          </div>
          <div class="flex flex-col">
            <dd class="font-display text-xl leading-7 font-medium whitespace-nowrap tabular-nums">{capacity.online} / {capacity.total}</dd>
            <dt class="text-xs text-muted-foreground">{t(messages.runnersOnline)}</dt>
          </div>
          {#if wait !== null}
            <div class="flex flex-col">
              <dd class="font-display text-xl leading-7 font-medium tabular-nums">{durationText(wait)}</dd>
              <dt class="text-xs text-muted-foreground">{t(messages.waitP50)}</dt>
            </div>
          {/if}
        </dl>
        <div class="min-h-0 flex-1" {@attach tableRows.attach}>{@render table()}</div>
        {#if usage}
          <div class="flex shrink-0 flex-col gap-1.5">
            <p class="flex items-center text-xs">
              <span>{t(messages.busyLastDay)}</span>
              <span class="ml-auto text-muted-foreground">{t(messages.averagePerHour(usage.capacity))}</span>
            </p>
            <div class="flex h-[88px] items-end gap-1" role="img" aria-label={t(messages.busyLastDay)}>
              {#each usage.buckets as bucket (bucket.start)}
                <ChartSegment
                  tone={bucket.average >= hot ? 'warning' : 'passed'}
                  class="min-w-0 flex-1 rounded-[2px]"
                  style="height: {Math.max(3, (bucket.average / highest) * 100)}%"
                />
              {/each}
            </div>
            {#if hourLabels.length}
              <div class="flex justify-between text-xs text-muted-foreground tabular-nums">
                {#each hourLabels as label, index (index)}<span>{label}</span>{/each}
              </div>
            {/if}
          </div>
        {/if}
      </div>
    {/if}
  </WidgetBody>
</Widget>
