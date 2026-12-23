<script lang="ts">
  import WorkflowIcon from '@lucide/svelte/icons/workflow';
  import { createQuery, isRetrying } from '@scylla/core-sdk';
  import { enter, ErrorState, ListSkeleton, ScyllaDialog, SearchField } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { scyllaNavigate } from '@platform/context';
  import { latestVersion } from '@base/features/pipeline/domain/entities/fragment.entity.ts';
  import { communityMessages } from '@base/features/pipeline/presentation/messages/community.messages.ts';
  import { pipelineQueries } from '@base/features/pipeline/presentation/pipeline.queries.ts';
  import type { FragmentDetail } from './fragment-detail.state.svelte.ts';

  let { detail }: { detail: FragmentDetail } = $props();

  const open = $derived(detail.picker.current !== null);
  const pipelinesQuery = createQuery(() => ({
    ...pipelineQueries.allOfWorkspace(detail.fragment?.workspaceId ?? null),
    enabled: open && !!detail.fragment,
  }));

  const retrying = $derived(!pipelinesQuery.data && isRetrying(pipelinesQuery));
  const failed = $derived(retrying || (!pipelinesQuery.data && pipelinesQuery.isError));

  let query = $state('');

  // Only the editor opens a pipeline to change: a file pipeline changes in its repository.
  const pipelines = $derived(
    (pipelinesQuery.data?.items ?? [])
      .filter(pipeline => pipeline.origin.source === 'editor' && !pipeline.origin.archivedAt)
      .filter(pipeline => pipeline.name.toLowerCase().includes(query.trim().toLowerCase())),
  );

  const name = $derived(detail.fragment?.name ?? '');
  const next = $derived(detail.fragment ? latestVersion(detail.fragment).number + 1 : 1);

  const close = () => {
    query = '';
    detail.picker.close();
  };

  const openPipeline = (projectId: string, pipelineId: string) => {
    close();
    scyllaNavigate.goToWorkspaceRoute(`projects/${projectId}/edit/${pipelineId}`);
  };
</script>

<ScyllaDialog
  {open}
  onOpenChange={isOpen => {
    if (!isOpen) close();
  }}
  title={detail.picker.shown === 'publish'
    ? t(communityMessages.publishVersionTitle(name, next))
    : t(communityMessages.usePipelineTitle(name))}
  description={detail.picker.shown === 'publish'
    ? t(communityMessages.publishVersionDescription(name))
    : t(communityMessages.usePipelineDescription(name))}
  size="md"
>
  <SearchField
    size="sm"
    label={t(communityMessages.searchPipelines)}
    placeholder={t(communityMessages.searchPipelines)}
    bind:value={query}
  />
  <!-- 4 px of room for the ring of a row: the rows keep their place (`mt-2` + 4 px = 12 px).
    One height in each state: the dialog keeps its size when the pipelines arrive or a search. -->
  <div class="relative -mx-1 mt-2 -mb-1 h-74 overflow-y-auto p-1" data-part="pipeline-choices">
    {#if failed}
      <ErrorState
        size="compact"
        title={t(communityMessages.pipelinesLoadFailed)}
        onRetry={() => void pipelinesQuery.refetch()}
        {retrying}
        class="min-h-full justify-center py-0"
      />
    {:else if pipelinesQuery.isLoading}
      <ListSkeleton
        rows={8}
        rowClass="h-9 w-full rounded-md"
        class="gap-0"
        label={t(communityMessages.loadingPipelines)}
      />
    {:else if !pipelines.length}
      <p
        in:enter
        class="flex h-full items-center justify-center p-2 text-center text-sm text-muted-foreground"
      >
        {t(communityMessages.noPipeline)}
      </p>
    {:else}
      <ul in:enter class="flex flex-col">
        {#each pipelines as pipeline (pipeline.id)}
          <li>
            <button
              type="button"
              class="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm hover:bg-muted"
              onclick={() => openPipeline(pipeline.projectId, pipeline.id)}
            >
              <WorkflowIcon class="size-4 shrink-0 text-muted-foreground" />
              <span class="truncate">{pipeline.name}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</ScyllaDialog>
