<script lang="ts">
  import type { Component, Snippet } from 'svelte';
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import PlayIcon from '@lucide/svelte/icons/play';
  import ServerIcon from '@lucide/svelte/icons/server';
  import UserPlusIcon from '@lucide/svelte/icons/user-plus';
  import ZapIcon from '@lucide/svelte/icons/zap';
  import { Permission, can } from '@platform/authz';
  import { contextStore, scyllaNavigate } from '@platform/context';
  import { createMutation } from '@scylla/core-sdk';
  import {
    enter,
    ErrorState,
    exit,
    ListSkeleton,
    MORPH_BOX_CLASS,
    morphHeight,
    Widget,
    type WidgetSize,
    WidgetState,
    type LucideIcon,
  } from '@scylla/ui';
  import { Button, Popover, PopoverContent, PopoverTrigger } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import {
    titledLoadFailureOf,
    type LoadFailure,
  } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { createRunPipeline } from '@base/features/pipeline';
  import { triggerMutations } from '@base/features/triggers';
  import { widgetMessages as messages } from '@base/features/dashboard/presentation/messages/widgets.messages.ts';
  import { quickActionMessages } from '@base/features/dashboard/presentation/messages/quick-actions.messages.ts';
  import type { ScheduleTrigger } from '@base/features/dashboard/domain/structs/schedule.struct.ts';
  import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';

  interface Props {
    widgets: DashboardWidgets;
    size?: WidgetSize;
    /** The controls of the edit mode, over the card. */
    editing?: Snippet;
  }

  let { widgets, size = 'm', editing }: Props = $props();

  type ActionId = 'run' | 'fire' | 'runner' | 'invite' | 'secret';

  interface Action {
    id: ActionId;
    label: string;
    icon: Component;
  }

  /** What the list of an action shows. */
  interface Choices {
    items: { id: string; name: string; detail: string }[];
    loading: boolean;
    failure: LoadFailure | undefined;
    empty: string;
  }

  const SMALL_ACTIONS = 4;

  // A label is never cut: a narrow card shows fewer actions. On a small phone, `s` has three labels
  // of two lines, and `m` one column of four.
  const S_CLASS =
    'h-7 w-full text-xs @max-3xl:h-6.5 @max-[22.5rem]:h-9 @max-[22.5rem]:justify-start @max-[22.5rem]:gap-1 @max-[22.5rem]:px-1.5 @max-[22.5rem]:text-left @max-[22.5rem]:leading-tight @max-[22.5rem]:nth-[n+4]:hidden';
  const M_CLASS =
    'h-9 w-[calc((100%-8px)/2)] text-sm @max-3xl:h-7 @max-3xl:text-xs @max-xs:h-6.5 @max-xs:w-full @max-xs:nth-[n+5]:hidden';

  const runner = createRunPipeline();
  let fireTarget = $state<ScheduleTrigger | null>(null);
  const fireNow = createMutation(() => triggerMutations.fireNow(fireTarget?.pipelineId ?? ''));

  let picking = $state<ActionId | null>(null);

  const pipelines = $derived([...(widgets.summaries.data?.items ?? [])].sort((a, b) => a.name.localeCompare(b.name)));
  const triggers = $derived([...(widgets.schedules.data?.triggers ?? [])].sort((a, b) => a.pipelineName.localeCompare(b.pipelineName)));

  /**
   * No data yet, also when the read waits for the network. A query that is off (a user who cannot
   * see the pipelines) does not wait.
   */
  const isWaiting = (query: { isPending: boolean; fetchStatus: string }) =>
    query.isPending && query.fetchStatus !== 'idle';

  const pipelineChoices = $derived<Choices>({
    items: pipelines.map(item => ({ id: item.id, name: item.name, detail: item.projectName })),
    loading: isWaiting(widgets.summaries),
    failure: titledLoadFailureOf(widgets.summaries, quickActionMessages.pipelinesLoadError),
    empty: t(messages.noPipelinesYet),
  });
  const triggerChoices = $derived<Choices>({
    items: triggers.map(item => ({ id: item.id, name: item.pipelineName, detail: item.name })),
    loading: isWaiting(widgets.schedules),
    failure: titledLoadFailureOf(widgets.schedules, quickActionMessages.triggersLoadError),
    empty: t(quickActionMessages.noTrigger),
  });

  const actions = $derived(
    (
      [
        can(Permission.RUN_PIPELINE) && widgets.canReadPipelines && { id: 'run', label: t(messages.runPipeline), icon: PlayIcon },
        can(Permission.MANAGE_TRIGGERS) && { id: 'fire', label: t(quickActionMessages.fireTrigger), icon: ZapIcon },
        can(Permission.CREATE_APP) && { id: 'runner', label: t(messages.addRunner), icon: ServerIcon },
        can(Permission.ADD_WORKSPACE_MEMBER) && { id: 'invite', label: t(messages.inviteMember), icon: UserPlusIcon },
        can(Permission.CREATE_SECRET) && { id: 'secret', label: t(quickActionMessages.addSecret), icon: KeyRoundIcon },
      ] as (Action | false)[]
    ).filter((item): item is Action => !!item),
  );
  const shown = $derived(size === 's' ? actions.slice(0, SMALL_ACTIONS) : actions);

  const go = (id: ActionId) => {
    if (id === 'runner') scyllaNavigate.goToWorkspaceRoute('/runners/new');
    if (id === 'invite') scyllaNavigate.goToWorkspaceRoute('/members');
    if (id === 'secret') scyllaNavigate.goToWorkspaceRoute('/secrets');
  };

  const run = (pipelineId: string) => {
    picking = null;
    void runner.run(pipelineId);
  };

  const fire = (trigger: ScheduleTrigger) => {
    picking = null;
    fireTarget = trigger;
    contextStore.getState().setProject(trigger.projectId, trigger.projectName);
    fireNow.mutate(trigger.id);
  };
</script>

{#snippet face(action: Action, props: Record<string, unknown> = {})}
  {@const Icon = action.icon}
  {#if size === 'xs'}
    <!-- The narrow grid has room for four, a small phone for three. -->
    <Button variant="outline" size="icon" class="size-8 @max-3xl:size-7 @max-3xl:nth-[n+5]:hidden @max-xs:nth-[n+4]:hidden" aria-label={action.label} data-hint={action.label} {...props}>
      <Icon aria-hidden="true" />
    </Button>
  {:else}
    <Button
      variant="outline"
      size="sm"
      data-hint={action.label}
      class={cn(
        'min-w-0 gap-1.5 px-2.5',
        size === 's' ? S_CLASS : M_CLASS,
      )}
      {...props}
    >
      <Icon aria-hidden="true" />
      <span class={cn('truncate', size === 's' && '@max-[22.5rem]:whitespace-normal')}>{action.label}</span>
    </Button>
  {/if}
{/snippet}

{#snippet picker(action: Action, { items, loading, failure, empty }: Choices, onPick: (id: string) => void)}
  <Popover open={picking === action.id} onOpenChange={open => (picking = open ? action.id : null)}>
    <PopoverTrigger>
      {#snippet child({ props })}{@render face(action, props)}{/snippet}
    </PopoverTrigger>
    <PopoverContent align="start" class="w-64 p-1">
      <p class="px-2 py-1.5 text-xs text-muted-foreground">{action.label}</p>
      <div class="relative -m-1 max-h-66 overflow-y-auto p-1">
        <div class={MORPH_BOX_CLASS} {@attach morphHeight}>
          {#if failure}
            <div out:exit><ErrorState size="compact" {...failure} /></div>
          {:else if loading}
            <div class="py-0.5" out:exit>
              <ListSkeleton class="gap-1" rowClass="h-7 w-full rounded-sm" />
            </div>
          {:else}
            <ul in:enter out:exit>
              {#each items as item (item.id)}
                <li>
                  <button
                    type="button"
                    class="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm hover:bg-muted"
                    onclick={() => onPick(item.id)}
                  >
                    <span class="truncate">{item.name}</span>
                    <span class="ml-auto truncate text-xs text-muted-foreground">{item.detail}</span>
                  </button>
                </li>
              {:else}
                <li class="px-2 py-1.5 text-sm text-muted-foreground">{empty}</li>
              {/each}
            </ul>
          {/if}
        </div>
      </div>
    </PopoverContent>
  </Popover>
{/snippet}

<Widget
  {size}
  {editing}
  title={t(messages.quickActions)}
  shortTitle={t(messages.short.actions)}
  icon={ZapIcon as LucideIcon}
>
  {#if actions.length === 0}
    <WidgetState state="locked" {size} description={t(messages.noActionAllowed)} />
  {:else}
    <div
      data-part="quick-actions"
      class={cn(
        'flex flex-1',
        size === 'xs' && 'items-center gap-2 @max-3xl:gap-1',
        size === 's' && 'flex-col gap-1.5 @max-3xl:gap-1',
        size !== 'xs' && size !== 's' && 'flex-wrap content-center justify-center gap-2 @max-xs:gap-1',
      )}
    >
      {#each shown as action (action.id)}
        {#if action.id === 'run'}
          {@render picker(
            action,
            pipelineChoices,
            run,
          )}
        {:else if action.id === 'fire'}
          {@render picker(
            action,
            triggerChoices,
            id => {
              const trigger = triggers.find(item => item.id === id);
              if (trigger) fire(trigger);
            },
          )}
        {:else}
          {@render face(action, { onclick: () => go(action.id) })}
        {/if}
      {/each}
    </div>
  {/if}
</Widget>
