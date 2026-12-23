<script lang="ts">
  import ZapIcon from '@lucide/svelte/icons/zap';
  import { can, Permission } from '@platform/authz';
  import { contextStore } from '@platform/context';
  import { createQuery, isRetrying } from '@scylla/core-sdk';
  import { EmptyState, enter, ErrorState, ListSkeleton } from '@scylla/ui';
  import { Skeleton } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import { toRune } from '@scylla/ui/stores';
  import { ScyllaError } from '@shared/utils/scylla-error.ts';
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
    TRIGGER_SKELETON_CARD_PX,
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
  const retrying = $derived(isRetrying(triggersQuery));
  // The triggers of a pipeline file have no row to delete.
  const ownTriggerIds = $derived(
    triggers.filter(trigger => !trigger.fromFile).map(trigger => trigger.id),
  );
  const hasGitTrigger = $derived(triggers.some(trigger => isGitSource(trigger.source)));
  const canManage = $derived(can(Permission.MANAGE_TRIGGERS));

  const linkQuery = createQuery(() => repositoryLinkQueries.byProject(projectId ?? ''));
  const provider = $derived(linkQuery.data?.provider);
  const origin = createPipelineOrigin(() => pipelineId ?? '');
  const gitEvents = createGitEvents({
    projectId: () => projectId ?? '',
    pipelineId: () => pipelineId ?? '',
  });

  const errorMessage = $derived(
    triggersQuery.error instanceof ScyllaError
      ? triggersQuery.error.userMessage()
      : t(triggersMessages.loadError),
  );
</script>

{#if !pipelineId || !projectId}
  <ErrorState message={t(triggersMessages.pipelineIdMissing)} />
{:else}
  <!-- The header reads no data: it shows in each state, with no count before the list. -->
  <div class="flex min-h-full w-full shrink-0 flex-col gap-4 pb-20" data-tour="triggers">
    <TriggersHeader
      count={triggersQuery.data ? triggers.length : undefined}
      triggerIds={ownTriggerIds}
      {pipelineId}
      onNew={() => triggersNavigation.toCreate(pipelineId)}
    />

    {#if triggersQuery.isLoading && !retrying}
      <!-- The three cards of `TriggersOverview`, then the table. Between 768 and 1024 px the
        text of the real cards wraps: they are 110 px high. -->
      <div data-part="triggers-overview-skeleton" class="grid gap-4 md:grid-cols-3" aria-hidden="true">
        {#each ['h-8', 'h-5', 'h-8'] as line, index (index)}
          <div
            class="skeleton-frame flex items-center gap-3 rounded-2xl border px-6 py-3 md:max-lg:min-h-[110px]"
          >
            <Skeleton class="size-4 shrink-0" />
            <div class="flex min-w-0 flex-col">
              <div class={cn('flex items-center', line)}><Skeleton class="h-4 w-12" /></div>
              <div class="flex h-4 items-center"><Skeleton class="h-3 w-24 max-w-full" /></div>
            </div>
          </div>
        {/each}
      </div>
      <ListSkeleton
        variant="table"
        rows={5}
        cardHeight={TRIGGER_SKELETON_CARD_PX}
        cardsBelow={TRIGGER_CARDS_BELOW_PX}
      />
    {:else if triggersQuery.isError || retrying}
      <ErrorState message={errorMessage} onRetry={() => void triggersQuery.refetch()} {retrying} />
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
          <TriggersTable
            {triggers}
            {pipelineId}
            {pipelineName}
            {provider}
            filePath={origin.filePath}
          />
        {:else}
          <EmptyState
            icon={ZapIcon}
            title={t(triggersMessages.noTriggersYet)}
            description={t(triggersMessages.noTriggersBody)}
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
  </div>
{/if}

<GitEventsDialog {gitEvents} />
