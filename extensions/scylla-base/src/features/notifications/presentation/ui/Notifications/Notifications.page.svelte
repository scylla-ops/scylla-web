<script lang="ts">
  import { workspaceQueries } from '@base/features/workspace';
  import { Permission, RequirePermission } from '@platform/authz';
  import { contextStore, navigateTo } from '@platform/context';
  import { imageUrl } from '@platform/grpc';
  import { createQuery, Redirect, routeParams } from '@scylla/core-sdk';
  import { PageFrame, PageHeader } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
  } from '@scylla/ui/primitives';
  import { toRune } from '@scylla/ui/stores';
  import { WorkspaceIcon } from '@shared/presentation/ui';
  import { notificationMessages as messages } from '../../messages/notifications.messages.ts';
  import FailedRuns from './FailedRuns.svelte';
  import {
    filterHidesRows,
    notificationFilterOf,
    notificationView,
    notificationViewHref,
  } from './notification-views.registry.ts';
  import NotificationsInbox from './NotificationsInbox.svelte';
  import NotificationsNav from './NotificationsNav.svelte';

  /** The value of the select with no filter. */
  const ALL = 'all';

  interface Props {
    /** Absent on the `personal` mount (`/notifications/<view>`). */
    workspaceSlug?: string;
    view?: string;
  }

  let { workspaceSlug, view }: Props = $props();

  const context = toRune(contextStore);
  const workspace = $derived(context().workspace);
  const workspaces = createQuery(() => workspaceQueries.mine());

  let workspaceId = $state(ALL);

  // The view changes inside the page (`inPageParams`): read it from the route, not the props.
  const current = $derived(notificationView(routeParams().view ?? view));
  // The failed runs are those of a workspace: the personal mount has none.
  const known = $derived(current && (current.filter || workspaceSlug) ? current : undefined);
  const chosen = $derived(workspaces.data?.find(item => item.id === workspaceId));

  /** The clear action gives the focus to the filter that stays: the select of the workspace. */
  const WORKSPACE_SELECT_ID = 'notifications-workspace';
  const clearFilter = () => {
    workspaceId = ALL;
    if (known?.filter && filterHidesRows(notificationFilterOf(known.filter, null))) {
      navigateTo(notificationViewHref(workspaceSlug, 'inbox'));
    }
    document.getElementById(WORKSPACE_SELECT_ID)?.focus();
  };
</script>

{#snippet workspaceSelect()}
  {#if known?.filter}
    <Select type="single" bind:value={workspaceId}>
      <SelectTrigger
        id={WORKSPACE_SELECT_ID}
        aria-label={t(messages.workspace)}
        class="w-56 max-sm:w-full"
      >
        <SelectValue class="flex min-w-0 items-center gap-2">
          {#if chosen}
            <WorkspaceIcon icon={chosen.icon} {imageUrl} size={16} />
            <span class="truncate">{chosen.name}</span>
          {:else}
            {t(messages.allWorkspaces)}
          {/if}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL} label={t(messages.allWorkspaces)}>
          {t(messages.allWorkspaces)}
        </SelectItem>
        {#each workspaces.data ?? [] as item (item.id)}
          <SelectItem value={item.id} label={item.name}>
            <span class="flex min-w-0 items-center gap-2">
              <WorkspaceIcon icon={item.icon} {imageUrl} size={16} />
              <span class="truncate">{item.name}</span>
            </span>
          </SelectItem>
        {/each}
      </SelectContent>
    </Select>
  {/if}
{/snippet}

{#if !known}
  <Redirect to="../inbox" />
{:else}
  <PageFrame width="column">
    <PageHeader title={t(messages.title)} secondary={workspaceSelect} />

    <div class="flex w-full flex-col gap-6 md:flex-row md:items-start md:gap-10">
      <!-- In a workspace, the second sidebar of the shell has these links. -->
      {#if !workspaceSlug}
        <NotificationsNav current={known.id} />
      {/if}

      <div class="flex min-w-0 flex-1 flex-col gap-4">
        {#if known.filter}
          <!-- A new list starts on its first page, with no selection. -->
          {#key `${known.id}:${workspaceId}`}
            <NotificationsInbox
              filter={notificationFilterOf(known.filter, workspaceId === ALL ? null : workspaceId)}
              slug={workspace.slug}
              onClearFilter={clearFilter}
            />
          {/key}
        {:else if workspace.id && workspace.slug}
          <RequirePermission
            permission={Permission.LIST_JOBS_BY_WORKSPACE}
            target={{ workspaceId: workspace.id }}
          >
            <FailedRuns workspaceId={workspace.id} slug={workspace.slug} />
          </RequirePermission>
        {/if}
      </div>
    </div>
  </PageFrame>
{/if}
