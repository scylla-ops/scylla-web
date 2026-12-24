<script lang="ts">
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import XIcon from '@lucide/svelte/icons/x';
  import { can, Permission } from '@platform/authz';
  import { contextStore, currentSearch, navigateTo, workspaceUrl } from '@platform/context';
  import { isRetrying } from '@scylla/core-sdk';
  import {
    AddRow,
    DataTable,
    EmptyState,
    enter,
    ErrorState,
    keepHeight,
    ListSkeleton,
    PageAction,
    PageFrame,
    PageHeader,
    pageIn,
    Pagination,
    SearchField,
  } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
  } from '@scylla/ui/primitives';
  import { imageUrl } from '@platform/grpc';
  import { Identity, WorkspaceIcon } from '@shared/presentation/ui';
  import { formatDay, getRelativeTime } from '@shared/utils/date-utils.ts';
  import type {
    WorkspaceEntity,
    WorkspaceOrder,
  } from '@base/features/workspace/domain/entities/workspace.entity.ts';
  import { workspaceAdminMessages as messages } from '@base/features/workspace/presentation/messages/workspace-admin.messages.ts';
  import AddWorkspaceDialog from '../AddWorkspaceDialog/AddWorkspaceDialog.svelte';
  import {
    WORKSPACE_CARDS_BELOW_PX,
    WORKSPACE_SKELETON_CARD,
    workspaceColumns,
  } from './workspace-admin.columns.ts';
  import { createWorkspaceAdmin } from './workspace-admin.state.svelte.ts';

  // The switcher gives the text of its search: `?q=`.
  const admin = createWorkspaceAdmin(new URLSearchParams(currentSearch()).get('q') ?? '');
  const list = admin.list;
  const retrying = $derived(isRetrying(list));
  const items = $derived(list.data?.items ?? []);

  const canCreate = $derived(can(Permission.CREATE_WORKSPACE));
  let addOpen = $state(false);

  const ORDERS: { value: WorkspaceOrder; label: string }[] = [
    { value: 'name', label: t(messages.orderName) },
    { value: 'newest', label: t(messages.orderNewest) },
    { value: 'oldest', label: t(messages.orderOldest) },
    { value: 'activity', label: t(messages.orderActivity) },
  ];
  const orderLabel = $derived(ORDERS.find(order => order.value === admin.order)?.label);

  /** The same switch as the switcher: the workspace becomes the active one. */
  const open = (workspace: WorkspaceEntity) => {
    contextStore.getState().setWorkspace(workspace.id, workspace.name, workspace.slug);
    navigateTo(workspaceUrl(workspace.slug));
  };

  const SEARCH_ID = 'workspace-admin-search';
  const clearSearch = () => {
    admin.query = '';
    document.getElementById(SEARCH_ID)?.focus();
  };

  const columns = $derived(
    workspaceColumns({
      name: nameCell,
      owner: ownerCell,
      members: membersCell,
      projects: projectsCell,
      created: createdCell,
      lastActivity: lastActivityCell,
    }),
  );
</script>

{#snippet nameCell(workspace: WorkspaceEntity)}
  <span class="flex min-w-0 items-center gap-2">
    <WorkspaceIcon icon={workspace.icon} {imageUrl} size={20} />
    <!-- A real button: the keyboard opens the workspace, and the click does not reach the row. -->
    <button
      type="button"
      class="block min-w-0 truncate rounded-sm text-left text-sm font-medium outline-hidden hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={t(messages.openWorkspace(workspace.name))}
      title={`${workspace.name} (${workspace.slug})`}
      onclick={event => {
        event.stopPropagation();
        open(workspace);
      }}
    >
      {workspace.name}
    </button>
  </span>
{/snippet}

{#snippet ownerCell(workspace: WorkspaceEntity)}
  {#if workspace.owner}
    <Identity profile={workspace.owner} class="w-full" />
  {:else}
    <span class="text-xs text-muted-foreground">{t(messages.noOwner)}</span>
  {/if}
{/snippet}

{#snippet membersCell(workspace: WorkspaceEntity)}
  <span class="tabular-nums">{workspace.memberCount ?? 0}</span>
{/snippet}

{#snippet projectsCell(workspace: WorkspaceEntity)}
  <span class="tabular-nums">{workspace.projectCount ?? 0}</span>
{/snippet}

{#snippet createdCell(workspace: WorkspaceEntity)}
  <span class="block truncate text-xs text-muted-foreground">
    {workspace.createdAt ? formatDay(workspace.createdAt.toISOString()) : ''}
  </span>
{/snippet}

{#snippet noMatch()}
  <!-- With no search, nothing can be cleared: no action. The action follows the search of the
    list, not the field: it stays until the list changes, so the state moves once. -->
  <EmptyState
    size="compact"
    icon={SearchXIcon}
    title={t(messages.noWorkspace)}
    description={t(messages.noWorkspaceHint)}
    action={admin.searched
      ? { label: t(messages.clearSearch), icon: XIcon, onSelect: clearSearch }
      : undefined}
  />
{/snippet}

{#snippet lastActivityCell(workspace: WorkspaceEntity)}
  <span class="block truncate text-xs text-muted-foreground">
    {workspace.lastActivityAt
      ? getRelativeTime(workspace.lastActivityAt.toISOString())
      : t(messages.noActivity)}
  </span>
{/snippet}

{#snippet newWorkspace()}
  {#if canCreate}
    <PageAction label={t(messages.newWorkspace)} onclick={() => (addOpen = true)} />
  {/if}
{/snippet}

<PageFrame>
  <PageHeader title={t(messages.title)} description={t(messages.hint)} pinned={newWorkspace} />

  <div class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
    <SearchField
      id={SEARCH_ID}
      value={admin.query}
      onInput={value => (admin.query = value)}
      placeholder={t(messages.search)}
      label={t(messages.search)}
      shortcut
    />
    <Select
      type="single"
      value={admin.order}
      onValueChange={value => {
        if (value) admin.order = value as WorkspaceOrder;
      }}
    >
      <SelectTrigger class="w-full md:w-48" aria-label={t(messages.order)}>
        <SelectValue placeholder={t(messages.order)}>{orderLabel}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {#each ORDERS as order (order.value)}
          <SelectItem value={order.value} label={order.label}>{order.label}</SelectItem>
        {/each}
      </SelectContent>
    </Select>
  </div>

  {#if list.isPending && !retrying}
    <ListSkeleton
      variant="table"
      rows={5}
      rowClass={WORKSPACE_SKELETON_CARD}
      cardsBelow={WORKSPACE_CARDS_BELOW_PX}
    />
  {:else if isLoadFailed(list)}
    <ErrorState message={t(messages.loadError)} onRetry={() => void list.refetch()} {retrying} />
  {:else}
    <!-- The first list fades in here: `pageIn` plays only when the list changes. -->
    <div class="flex flex-col gap-6" in:enter>
      <!-- A search, or a last page with fewer rows, does not move the pages under the table. -->
      <div {@attach keepHeight(() => admin.knownTotal)}>
        {#key list.data}
          <div
            class="flex flex-col gap-3 transition-opacity motion-reduce:transition-none"
            class:opacity-60={list.isPlaceholderData}
            in:pageIn
          >
            <DataTable
              {columns}
              data={items}
              getRowId={workspace => workspace.id}
              onRowClick={row => open(row.original)}
              alignRowsCenter
              empty={noMatch}
            />
          </div>
        {/key}
        <AddRow
          label={t(messages.newWorkspace)}
          shown={canCreate &&
            items.length > 0 &&
            !admin.pagination.hasNext &&
            admin.query.trim() === '' &&
            admin.searched === ''}
          onclick={() => (addOpen = true)}
        />
      </div>
      {#if admin.pagination.totalCount > 0}
        <Pagination paginationInfo={admin.pagination} onPageChange={page => admin.goTo(page)} />
      {/if}
    </div>
  {/if}
</PageFrame>

<AddWorkspaceDialog open={addOpen} setOpen={open => (addOpen = open)} stay />
