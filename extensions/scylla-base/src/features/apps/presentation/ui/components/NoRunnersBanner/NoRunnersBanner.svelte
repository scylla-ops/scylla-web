<script lang="ts">
  import type { Snippet } from 'svelte';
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
  const anyConnected = $derived((runnersQuery.data ?? []).some(runner => runner.connected));
</script>

<!--
  Shown when jobs are queued and no runner is connected. Without the right to list the apps,
  the connection is unknown: the banner only points at the runners.
-->
{#snippet banner(children: Snippet)}
  <div
    class="flex items-center gap-2.5 rounded-md border px-3 py-2 text-xs text-muted-foreground"
    in:unfold
    out:fold
  >
    <span class="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-warning"></span>
    {@render children()}
  </div>
{/snippet}

{#if hasPendingJobs && !runnersQuery.isLoading}
  {#if !canListRunners}
    {@render banner(cannotLook)}
  {:else if !anyConnected}
    {@render banner(noneConnected)}
  {/if}
{/if}

{#snippet cannotLook()}
  <span>{t(appsMessages.jobsQueuedCheckRunners)}</span>
{/snippet}

{#snippet noneConnected()}
  <span>{t(appsMessages.noRunnerConnected)}</span>
  <button
    type="button"
    onclick={() => scyllaNavigate.goToWorkspaceRoute(canAdd ? '/runners/new' : '/runners')}
    class="ml-auto shrink-0 font-medium text-primary hover:underline"
  >
    {t(appsMessages.setUpARunner)} →
  </button>
{/snippet}
