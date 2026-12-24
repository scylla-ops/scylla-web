<script lang="ts">
  import ZapIcon from '@lucide/svelte/icons/zap';
  import { can, Permission } from '@platform/authz';
  import { contextStore } from '@platform/context';
  import { createQuery } from '@scylla/core-sdk';
  import { AddRow, EmptyState, enter, ErrorState, ListSkeleton, PageFrame } from '@scylla/ui';
  import { Skeleton } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import { createSelection } from '@scylla/ui/state';
  import { toRune } from '@scylla/ui/stores';
  import { askAdminOf } from '@shared/presentation/messages/ask-admin.messages.ts';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { t } from '@scylla/ui/i18n';
  import { repositoryLinkQueries } from '@base/features/integrations';
  import { createGitEvents, GitEventsDialog, GitEventsNote } from '@base/features/pipeline';
  import { isGitSource } from '@base/features/triggers/domain/entities/trigger.entity.ts';
  import { triggerQueries } from '@base/features/triggers/presentation/triggers.queries.ts';
  import * as triggersNavigation from '@base/features/triggers/presentation/mappers/triggers-navigation.mapper.ts';
  import GitTriggerNotes from '../components/GitTriggerNotes/GitTriggerNotes.svelte';
  import TriggersHeader from '../components/TriggersHeader/TriggersHeader.svelte';
  import TriggersOverview from '../components/TriggersOverview/TriggersOverview.svelte';
  import TriggersTable from '../triggers-table/TriggersTable.svelte';
  import {
    TRIGGER_CARDS_BELOW_PX,
    TRIGGER_SKELETON_CARD,
  } from '../triggers-table/triggers-table.columns.ts';
  import { createPipelineOrigin } from '../pipeline-origin.state.svelte.ts';
  import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';

  interface Props {
    pipelineId?: string;
    projectId?: string;
  }

  let { pipelineId, projectId }: Props = $props();

  const context = toRune(contextStore);
  const pipelineName = $derived(context().pipeline?.name ?? '');

  const triggersQuery = createQuery(() => triggerQueries.byPipeline(pipelineId ?? ''));
  const triggers = $derived(triggersQuery.data ?? []);
  const failure = $derived(titledLoadFailureOf(triggersQuery, triggersMessages.loadError));
  // The triggers of a pipeline file have no row to delete.
  const ownTriggerIds = $derived(
    triggers.filter(trigger => !trigger.fromFile).map(trigger => trigger.id),
  );
  const hasGitTrigger = $derived(triggers.some(trigger => isGitSource(trigger.source)));
  const canManage = $derived(can(Permission.MANAGE_TRIGGERS));
  const selection = createSelection('triggers');

  const linkQuery = createQuery(() => repositoryLinkQueries.byProject(projectId ?? ''));
  const provider = $derived(linkQuery.data?.provider);
  const origin = createPipelineOrigin(() => pipelineId ?? '');
  const gitEvents = createGitEvents({
    projectId: () => projectId ?? '',
    pipelineId: () => pipelineId ?? '',
  });
</script>

{#if !pipelineId || !projectId}
  <ErrorState message={t(triggersMessages.pipelineIdMissing)} />
{:else}
  <!-- The header reads no data: it shows in each state, with no count before the list. -->
  <PageFrame data-tour="triggers">
    <TriggersHeader
      count={triggersQuery.data ? triggers.length : undefined}
      triggerIds={ownTriggerIds}
      {pipelineId}
      onNew={() => triggersNavigation.toCreate(pipelineId)}
    />

    {#if failure}
      <ErrorState {...failure} />
    {:else if triggersQuery.isLoading}
      <!-- The three cards of `TriggersOverview`, then the table. In a narrow box, one line. -->
      <div class="@container" aria-hidden="true">
      <div class="flex h-8 items-start @[40rem]:hidden"><Skeleton class="h-3 w-56 max-w-full" /></div>
      <div data-part="triggers-overview-skeleton" class="grid grid-cols-3 gap-4 @max-[40rem]:hidden">
        {#each ['h-8', 'h-5', 'h-8'] as line, index (index)}
          <div
            class="skeleton-frame flex items-center gap-3 rounded-2xl border px-6 py-3 @max-[47rem]:min-h-[98px]"
          >
            <Skeleton class="size-4 shrink-0" />
            <div class="flex min-w-0 flex-col">
              <div class={cn('flex items-center', line)}><Skeleton class="h-4 w-12" /></div>
              <div class="flex h-4 items-center"><Skeleton class="h-3 w-24 max-w-full" /></div>
            </div>
          </div>
        {/each}
      </div>
      </div>
      <ListSkeleton
        variant="table"
        rows={5}
        rowClass={TRIGGER_SKELETON_CARD}
        cardsBelow={TRIGGER_CARDS_BELOW_PX}
      />
    {:else}
      <!-- An opt-in that is on stays visible, so that an admin can revoke it. -->
      {#if gitEvents.needed && (gitEvents.allowed || hasGitTrigger)}
        <GitEventsNote {gitEvents} />
      {/if}

      {#if triggers.length > 0}
        <TriggersOverview {triggers} />
      {/if}

      <!-- The fade is here: in a nested block, the table or the state would come with none. -->
      <div class="-m-1 overflow-hidden p-1" in:enter>
        {#if triggers.length > 0}
          <!-- A box of its own: the table has 100% height, and would push the row out of the clip. -->
          <div>
            <TriggersTable
              {triggers}
              {pipelineId}
              {pipelineName}
              {provider}
              filePath={origin.filePath}
            />
          </div>
          <AddRow
            label={t(triggersMessages.newTrigger)}
            shown={canManage && selection.selectedIds.length === 0}
            onclick={() => triggersNavigation.toCreate(pipelineId)}
          />
        {:else}
          <EmptyState
            icon={ZapIcon}
            title={t(triggersMessages.noTriggersYet)}
            description={canManage
              ? t(triggersMessages.noTriggersBody)
              : t(askAdminOf(context().workspace.name ?? ''))}
            action={canManage && pipelineId
              ? {
                  label: t(triggersMessages.newTrigger),
                  onSelect: () => triggersNavigation.toCreate(pipelineId),
                }
              : undefined}
          />
        {/if}
      </div>

      {#if hasGitTrigger}
        <GitTriggerNotes {provider} />
      {/if}
    {/if}
  </PageFrame>
{/if}

<GitEventsDialog {gitEvents} />
