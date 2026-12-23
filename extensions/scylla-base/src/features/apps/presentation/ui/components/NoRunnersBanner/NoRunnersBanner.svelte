<script lang="ts">
  import { can, Permission } from '@platform/authz';
  import { scyllaNavigate, contextStore } from '@platform/context';
  import { createQuery } from '@scylla/core-sdk';
  import { fold, unfold } from '@scylla/ui';
  import { toRune } from '@scylla/ui/stores';
  import { t } from '@scylla/ui/i18n';
  import { appQueries } from '@base/features/apps/presentation/apps.queries.ts';
  import { appsMessages } from '@base/features/apps/presentation/messages/apps.messages.ts';

  interface Props {
    hasPendingJobs: boolean;
  }

  let { hasPendingJobs }: Props = $props();

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id ?? '');

  // Checked again: without the permission the banner says something else.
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
  Shown when jobs are queued and no runner is connected. Without the right to list the apps,
  the connection is unknown: the banner only points at the runners.
-->
{#if notice}
  <!-- One block around the banner: in a nested one, it would come with no motion. -->
  <div
    class="flex items-center gap-2.5 rounded-md border px-3 py-2 text-xs text-muted-foreground"
    in:unfold
    out:fold
  >
    <span class="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-warning"></span>
    {#if notice === 'cannot-look'}
      <span>{t(appsMessages.jobsQueuedCheckRunners)}</span>
    {:else}
      <span>{t(appsMessages.noRunnerConnected)}</span>
      <button
        type="button"
        onclick={() => scyllaNavigate.goToWorkspaceRoute(canAdd ? '/runners/new' : '/runners')}
        class="ml-auto shrink-0 font-medium text-primary hover:underline"
      >
        {t(appsMessages.setUpARunner)} →
      </button>
    {/if}
  </div>
{/if}
