<script lang="ts">
  import InfoIcon from '@lucide/svelte/icons/info';
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import XIcon from '@lucide/svelte/icons/x';
  import { can, Permission } from '@platform/authz';
  import { scyllaNavigate } from '@platform/context';
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import {
    AddRow,
    ConfirmOperationAlertDialog,
    EmptyState,
    enter,
    ErrorState,
    keepHeight,
    ListSkeleton,
    PageAction,
    PageFrame,
    PageHeader,
    SearchField,
    SegmentedControl,
  } from '@scylla/ui';
  import { createDialogTarget } from '@scylla/ui/state';
  import { intlLocale, t } from '@scylla/ui/i18n';
  import { Skeleton } from '@scylla/ui/primitives';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import type { UserEntity } from '@base/features/user/domain/entities/user.entity.ts';
  import { userName } from '@shared/presentation/ui';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
  import { userMutations, userQueries } from '@base/features/user/presentation/user.queries.ts';
  import AddUserDialog from './AddUserDialog/AddUserDialog.svelte';
  import InstanceRolesDialog from './InstanceRolesDialog/InstanceRolesDialog.svelte';
  import { filterUsers, holdsInstanceRole, type UserFilter } from './user-filter.ts';
  import UserTable from './user-table/UserTable.svelte';
  import { USER_CARDS_BELOW_PX, USER_SKELETON_CARD } from './user-table/user-table.columns.ts';

  const usersQuery = createQuery(() => userQueries.list());
  const users = $derived(usersQuery.data?.items ?? []);
  const failure = $derived(titledLoadFailureOf(usersQuery, userMessages.loadError));
  const meQuery = createQuery(() => userQueries.me());
  const currentUserId = $derived(meQuery.data?.id);

  const deleteUser = createMutation(() => userMutations.remove());

  let filter = $state<UserFilter>('all');
  let search = $state('');
  let addOpen = $state(false);
  const rolesOf = createDialogTarget<UserEntity>();
  const deleting = createDialogTarget<UserEntity>();

  const shown = $derived(filterUsers(users, filter, search));
  const filterOptions = $derived([
    { value: 'all' as const, label: t(userMessages.filterAll), count: users.length },
    {
      value: 'roles' as const,
      label: t(userMessages.filterWithRole),
      count: users.filter(holdsInstanceRole).length,
    },
  ]);

  const canCreate = $derived(can(Permission.CREATE_USER));
  const canDelete = $derived(can(Permission.DELETE_USER));
  const canChangeRoles = $derived(can(Permission.MANAGE_SYSTEM_GRANTS));

  const confirmDelete = () => {
    if (deleting.current) deleteUser.mutate(deleting.current.id, { onSuccess: deleting.close });
  };

  const SEARCH_ID = 'users-search';
  const clearFilters = () => {
    filter = 'all';
    search = '';
    document.getElementById(SEARCH_ID)?.focus();
  };
</script>

{#snippet noMatch()}
  <EmptyState
    size="compact"
    icon={SearchXIcon}
    title={t(userMessages.noUserMatches)}
    description={t(userMessages.noUserMatchesHint)}
    action={{ label: t(userMessages.clearFilters), icon: XIcon, onSelect: clearFilters }}
  />
{/snippet}

{#snippet workspaceRolesNote()}
  <!-- It comes with the table: before, the rows that load would move it. -->
  <aside class="flex gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-4" in:enter>
    <InfoIcon class="mt-0.5 size-4 shrink-0 text-primary" />
    <div>
      <p class="text-sm font-medium">{t(userMessages.workspaceRolesTitle)}</p>
      <p class="mt-1 text-xs text-muted-foreground">{t(userMessages.workspaceRolesHint)}</p>
    </div>
  </aside>
{/snippet}

{#snippet addUser()}
  {#if canCreate}
    <PageAction label={t(userMessages.addUser)} onclick={() => (addOpen = true)} />
  {/if}
{/snippet}

<!-- The header reads no data: it shows in each state. -->
<PageFrame>
  <PageHeader title={t(userMessages.users)} description={t(userMessages.usersHint)} pinned={addUser} />

  {#if usersQuery.isLoading && !failure}
    <!-- The toolbar shows counts: one row of bars at its height, then the rows of the table. -->
    <div class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center" aria-hidden="true">
      <Skeleton data-part="user-search-skeleton" class="h-11 w-full md:h-8 md:w-72" />
      <Skeleton class="h-8 w-56 rounded-full" />
    </div>
    <ListSkeleton
      variant="table"
      rows={5}
      rowClass={USER_SKELETON_CARD[intlLocale()] ?? USER_SKELETON_CARD.en}
      cardsBelow={USER_CARDS_BELOW_PX}
    />
  {:else if failure}
    <ErrorState {...failure} />
  {:else}
    <div class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
      <SearchField
        id={SEARCH_ID}
        bind:value={search}
        placeholder={t(userMessages.searchUsers)}
        label={t(userMessages.searchUsers)}
        shortcut
      />
      <SegmentedControl
        value={filter}
        options={filterOptions}
        onChange={next => (filter = next)}
        aria-label={t(userMessages.filterLabel)}
      />
    </div>

    <div {@attach keepHeight(() => users.length)}>
      <!-- A box of its own: the table has 100% height. -->
      <div>
        <UserTable
          selfId={currentUserId}
          data={shown}
          {canChangeRoles}
          canDelete={user => canDelete && user.id !== currentUserId}
          onChangeRoles={rolesOf.open}
          onDelete={deleting.open}
          empty={noMatch}
          onView={user =>
            user.id === currentUserId
              ? scyllaNavigate.goToAccount()
              : scyllaNavigate.goToUser(user.id)}
        />
      </div>
      <AddRow
        label={t(userMessages.addUser)}
        shown={canCreate && shown.length > 0 && filter === 'all' && search.trim() === ''}
        onclick={() => (addOpen = true)}
      />
    </div>

    {@render workspaceRolesNote()}
  {/if}

  <AddUserDialog open={addOpen} setOpen={open => (addOpen = open)} />
  <InstanceRolesDialog
    open={rolesOf.current !== null}
    user={rolesOf.shown}
    onClose={rolesOf.close}
  />
  <ConfirmOperationAlertDialog
    open={deleting.current !== null}
    onOpenChange={open => {
      if (!open) deleting.close();
    }}
    onContinue={confirmDelete}
    title={t(userMessages.deleteUserTitle(deleting.shown ? userName(deleting.shown) : ''))}
    description={t(userMessages.deleteUserBody)}
    continueLabel={t(userMessages.deleteUser)}
    isLoading={deleteUser.isPending}
  />
</PageFrame>
