<script lang="ts">
  import type { Snippet } from 'svelte';
  import InboxIcon from '@lucide/svelte/icons/inbox';
  import { isOffline } from '@scylla/core-sdk';
  import { ChartDot, Widget, type LucideIcon, type WidgetSize } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { viewMessages as messages } from '@base/features/dashboard/presentation/messages/widgets-view.messages.ts';
  import { liveJobs } from '@base/features/dashboard/presentation/presenters/widget-rows.presenter.ts';
  import {
    capacityOf,
    dateLine,
  } from '@base/features/dashboard/presentation/presenters/view-figures.presenter.ts';
  import type { DashboardPeriodState } from '@base/features/dashboard/presentation/ui/dashboard-period.state.svelte.ts';
  import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
  import { viewPermissionName } from '@base/features/dashboard/presentation/presenters/permission-name.presenter.ts';
  import { linkMessages } from '@base/features/dashboard/presentation/messages/links.messages.ts';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { runnersLink, jobLink } from '../widget-navigation.ts';
  import WidgetBody from '../parts/WidgetBody.svelte';
  import WidgetLink from '../parts/WidgetLink.svelte';

  interface Props {
    widgets: DashboardWidgets;
    period: DashboardPeriodState;
    size?: WidgetSize;
    /** The controls of the edit mode, over the card. */
    editing?: Snippet;
    now?: () => number;
  }

  let { widgets, period, size = 'l', editing, now = Date.now }: Props = $props();

  const canRead = $derived(widgets.canReadPipelines && widgets.canReadJobs);
  /** The sentence speaks for all three: with one of them missing, it does not say that all is clear. */
  const sources = $derived([widgets.summaries, widgets.live, widgets.attention]);
  const retry = () => {
    for (const source of sources) if (source.isError) void source.refetch();
  };

  const live = $derived(liveJobs(widgets.liveJobs, widgets.pipelines, now()));
  const capacity = $derived(capacityOf(widgets.runners.data ?? []));
  const green = $derived(widgets.pipelineItems.filter(item => item.health === 'green').length);
  const total = $derived(widgets.pipelineItems.length);
  const count = $derived(widgets.attention.data?.openCount ?? 0);
  const waitingForRunner = $derived(live.waiting.filter(row => row.reason === 'runner'));
  const large = $derived(size === 'l');
  /** The first running job of each pipeline: its name opens it. */
  const firstOfEach = $derived(
    live.running.filter(
      (row, index) => live.running.findIndex(other => other.pipelineName === row.pipelineName) === index,
    ),
  );
</script>

<Widget {size} {editing} bare title={t(messages.summary)} icon={InboxIcon as LucideIcon}>
  <WidgetBody
    {size}
    retrySeconds={30}
    permission={canRead ? undefined : viewPermissionName('pipelines')}
    locked={!canRead || widgets.attentionLocked}
    loading={sources.some(source => source.isPending)}
    error={sources.some(source => isLoadFailed(source) || (source.isError && count === 0))}
    offline={sources.some(isOffline)}
    onRetry={retry}
  >
    <div data-part="sentence" class="flex min-h-0 flex-1 flex-col">
      <p class="text-xs text-muted-foreground">{dateLine(new Date(now()), period.timeZone ?? 'UTC')}</p>
      <p
        class={cn(
          'mt-3 font-medium tracking-tight',
          large ? 'text-5xl leading-[0.95]' : 'text-3xl leading-none',
        )}
      >
        {#if count > 0}
          <span>{count === 1 ? t(messages.oneThing) : t(messages.things(count))}</span>
          <br />
          {count === 1 ? t(messages.needsYouOne) : t(messages.needYou)}
        {:else}
          {t(messages.allClear)}
        {/if}
      </p>
      <p class={cn('mt-4 text-muted-foreground', large ? 'max-w-md text-base' : 'text-sm')}>
        {t(
          (count > 0 ? messages.restIsFine : messages.allIsFine)(
            live.running.length,
            waitingForRunner.length,
            green,
            total,
          ),
        )}
      </p>
      {#if large}
        <ul class="mt-auto flex flex-col gap-4 pb-2 text-sm">
          <li class="flex min-w-0 items-center gap-3">
            <ChartDot tone="running" />
            <span class="shrink-0 font-medium">{t(messages.running(live.running.length))}</span>
            <!-- The text is cut here: the padding keeps the focus ring of a link whole. -->
            <span class="-m-1 truncate p-1 text-xs text-muted-foreground">
              {#each firstOfEach as row, index (row.jobId)}{#if index > 0}<span class="px-1" aria-hidden="true">·</span>{/if}<WidgetLink link={jobLink(row)} data-hint={t(linkMessages.openJob)}>{row.pipelineName}</WidgetLink>{/each}
            </span>
          </li>
          <li class="flex min-w-0 items-center gap-3">
            <span class="size-2 shrink-0 rounded-full border border-foreground/60"></span>
            <span class="shrink-0 font-medium">{t(messages.waiting(live.waiting.length))}</span>
            {#if live.waiting[0]}
              <WidgetLink link={jobLink(live.waiting[0])} data-hint={t(linkMessages.openJob)} class="truncate text-xs text-muted-foreground">
                {t(messages.longest(live.waiting[0].waited))}
              </WidgetLink>
            {/if}
          </li>
          {#if capacity.total > 0}
            <li class="flex min-w-0 items-center gap-3">
              <ChartDot tone={capacity.online === capacity.total ? 'passed' : 'warning'} />
              <WidgetLink link={runnersLink()} data-hint={t(linkMessages.openRunners)} class="shrink-0 font-medium">
                {t(messages.runnersOnline(capacity.online, capacity.total))}
              </WidgetLink>
              <span class="truncate text-xs text-muted-foreground">
                {capacity.offline ? t(messages.offline(capacity.offline)) : t(messages.allOnline)}
              </span>
            </li>
          {/if}
        </ul>
      {/if}
    </div>
  </WidgetBody>
</Widget>
