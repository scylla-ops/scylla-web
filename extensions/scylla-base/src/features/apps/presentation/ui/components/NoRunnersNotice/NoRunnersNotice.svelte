<script lang="ts">
  import type { Snippet } from 'svelte';
  import { can, Permission } from '@platform/authz';
  import { scyllaNavigate, contextStore } from '@platform/context';
  import { createQuery } from '@scylla/core-sdk';
  import { enter, exit } from '@scylla/ui';
  import { toRune } from '@scylla/ui/stores';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { appQueries } from '@base/features/apps/presentation/apps.queries.ts';
  import { appsMessages } from '@base/features/apps/presentation/messages/apps.messages.ts';

  interface Props {
    hasPendingJobs: boolean;
    /** What the line shows with no notice: the id of the pipeline. */
    children: Snippet;
  }

  let { hasPendingJobs, children }: Props = $props();

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id ?? '');

  // Checked again: without the permission the notice says something else.
  const canListRunners = $derived(
    can(Permission.LIST_RUNNERS, { workspaceId: workspaceId || undefined }),
  );

  const canAdd = $derived(can(Permission.CREATE_APP, { workspaceId: workspaceId || undefined }));

  const runnersQuery = createQuery(() => appQueries.runners(workspaceId));

  const notice = $derived.by(() => {
    if (!hasPendingJobs) return undefined;
    if (!canListRunners) return 'cannot-look';
    // The runners load, or they did not load: nobody knows if one is connected.
    if (!runnersQuery.data) return undefined;
    return runnersQuery.data.some(runner => runner.connected) ? undefined : 'none-connected';
  });
</script>

<!--
  In the text line of the header of the jobs, after the id of the pipeline: the line keeps its 32 px
  and the table does not move. In a narrow header, the notice takes the place of the id. Without the
  right to list the runners, the connection is unknown: the text says only that jobs wait.
-->
<div class="grid min-h-8 min-w-0 items-center @lg/page-header:flex @lg/page-header:gap-2">
  <div
    class={cn(
      'col-start-1 row-start-1 min-w-0 transition-opacity motion-reduce:transition-none @lg/page-header:shrink-0',
      notice &&
        'invisible opacity-0 @lg/page-header:visible @lg/page-header:opacity-100',
    )}
  >
    {@render children()}
  </div>
  {#if notice}
    {@const text = t(
      notice === 'cannot-look' ? appsMessages.jobsWaitForRunner : appsMessages.noRunnerConnected,
    )}
    <p
      data-slot="no-runners-notice"
      class="col-start-1 row-start-1 flex min-w-0 items-center gap-2"
      in:enter
      out:exit
    >
      <span aria-hidden="true" class="hidden @lg/page-header:inline">·</span>
      <span aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-warning"></span>
      <span class="truncate" data-hint={text}>{text}</span>
      {#if notice === 'none-connected'}
        <button
          type="button"
          onclick={() => scyllaNavigate.goToWorkspaceRoute(canAdd ? '/runners/new' : '/runners')}
          class="shrink-0 cursor-pointer rounded-sm font-medium text-primary hover:underline"
        >
          {t(canAdd ? appsMessages.setUpARunner : appsMessages.seeRunners)}
        </button>
      {/if}
    </p>
  {/if}
</div>
