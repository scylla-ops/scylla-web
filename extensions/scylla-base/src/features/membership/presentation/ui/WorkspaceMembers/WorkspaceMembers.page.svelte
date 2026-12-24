<script lang="ts">
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import XIcon from '@lucide/svelte/icons/x';
  import { can, Permission } from '@platform/authz';
  import { contextStore, onOpenRequest, workspaceUrl } from '@platform/context';
  import {
    createQuery,
    currentSearch,
    navigateTo,
    routePathname,
    WidgetZone,
  } from '@scylla/core-sdk';
  import { accessQueries, workspaceRef } from '@base/features/access';
  import { appQueries } from '@base/features/apps';
  import { invitationQueries, loadPendingInvitations } from '@base/features/invitation';
  import { userQueries, type UserSummary } from '@base/features/user';
  import { invalidateWorkspaceMembers } from '@base/features/workspace';
  import {
    AddRow,
    EmptyState,
    enter,
    ErrorState,
    keepHeight,
    PageAction,
    PageFrame,
    PageHeader,
    SearchField,
    SegmentedControl,
  } from '@scylla/ui';
  import { createDialogTarget } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { toRune } from '@scylla/ui/stores';
  import { cn, toast } from '@scylla/ui/utils';
  import { askAdminOf } from '@shared/presentation/messages/ask-admin.messages.ts';
  import { isLoadFailed, titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import {
    membershipPoints,
    type WorkspaceMembersContext,
  } from '@base/features/membership/presentation/membership.points.ts';
  import {
    linkedApp,
    membershipMessages,
    workspaceBlurb,
  } from '../../messages/membership.messages.ts';
  import { appChoice, type ActorChoice } from '../../presenters/actor-choice.presenter.ts';
  import {
    buildMemberRows,
    filterMemberRows,
    OWNER_KEY,
    type MemberRow,
    type MemberTab,
  } from '../../presenters/member-rows.presenter.ts';
  import AddMembersDialog from '../components/AddMembersDialog/AddMembersDialog.svelte';
  import ChangeRolesDialog from '../components/ChangeRolesDialog/ChangeRolesDialog.svelte';
  import ChooseActorRow from '../components/ChooseActorRow/ChooseActorRow.svelte';
  import MembersTable from '../components/MembersTable/MembersTable.svelte';
  import AppOutsideDialog from '../components/RefusalDialogs/AppOutsideDialog.svelte';
  import LastOwnerDialog from '../components/RefusalDialogs/LastOwnerDialog.svelte';
  import RemoveMemberDialog from '../components/RemoveMemberDialog/RemoveMemberDialog.svelte';

  const context = toRune(contextStore);
  const workspace = $derived(context().workspace);
  const workspaceId = $derived(workspace.id);
  const workspaceName = $derived(workspace.name ?? '');
  const target = $derived({ workspaceId: workspaceId ?? undefined });

  const canManage = $derived(can(Permission.MANAGE_WORKSPACE_GRANTS, target));
  const canRead = $derived(can(Permission.LIST_WORKSPACE_MEMBERS, target));
  // Without LIST_USERS, a name finds nobody: only an email adds someone.
  const canListUsers = $derived(can(Permission.LIST_USERS));

  const usersQuery = createQuery(() => ({
    ...userQueries.list({ enabled: canListUsers }),
    meta: { toastsLoadError: true },
  }));
  const meQuery = createQuery(() => userQueries.me());
  const membersQuery = createQuery(() =>
    accessQueries.members(workspaceId ? workspaceRef(workspaceId) : null, { enabled: canRead }),
  );

  const addAction = membershipPoints.workspaceAddMember.resolve({
    withoutDirectory: 'deny',
    variant: 'default',
  });
  const showAdd = $derived(canListUsers || addAction.withoutDirectory === 'deny');

  let tab = $state<MemberTab>('people');
  let search = $state('');
  let addOpen = $state(false);
  const changing = createDialogTarget<MemberRow>();
  const removing = createDialogTarget<MemberRow>();
  const lastOwner = createDialogTarget<string>();
  let choosingApp = $state(false);
  const addingApp = createDialogTarget<ActorChoice>();
  const outside = createDialogTarget<string>();

  // A direct link gives a role to an app: `?addApp=<id>`. Another workspace gets a clear refusal.
  const linked = new URLSearchParams(currentSearch()).get('addApp');
  if (linked) {
    tab = 'apps';
    addingApp.open({ id: linked, name: t(linkedApp), kind: 'app' });
  }

  const appsQuery = createQuery(() => {
    const query = appQueries.list(workspaceId ?? '');
    return { ...query, enabled: query.enabled && choosingApp };
  });

  const failure = $derived(titledLoadFailureOf(membersQuery, membershipMessages.membersLoadError));

  const rows = $derived(buildMemberRows(membersQuery.data ?? []));
  const shown = $derived(filterMemberRows(rows, tab, search));
  const peopleCount = $derived(rows.filter(row => row.tab === 'people').length);
  const appCount = $derived(rows.filter(row => row.tab === 'apps').length);
  // With no list there is no count: its chip keeps its room.
  const countOf = (count: number) => ({
    count: membersQuery.data ? count : undefined,
    reserveCount: 9,
  });
  const tabOptions = $derived([
    { value: 'people' as const, label: t(membershipMessages.people), ...countOf(peopleCount) },
    { value: 'apps' as const, label: t(membershipMessages.apps), ...countOf(appCount) },
  ]);

  /** The directory gives the email when the caller can read it. */
  const userFor = (id: string): UserSummary | undefined =>
    usersQuery.data?.items.find(user => user.id === id);

  // With no list of the members, the page cannot say who is not one of them.
  const appChoices = $derived(
    (membersQuery.data ? (appsQuery.data ?? []) : [])
      .filter(app => !rows.some(row => row.actorId === app.id))
      .map(appChoice),
  );

  const isOwner = (row: MemberRow) => row.workspaceRoles.some(role => role.roleKey === OWNER_KEY);

  /** The last owner stays: the dialog says so before a call that the server refuses. */
  const askToRemove = (row: MemberRow) => {
    if (isOwner(row) && rows.filter(isOwner).length <= 1) lastOwner.open(row.name);
    else removing.open(row);
  };

  const candidates = $derived(
    (membersQuery.data ? (usersQuery.data?.items ?? []) : []).filter(
      user => !rows.some(row => row.actorId === user.id),
    ),
  );

  const reload = () => {
    if (workspaceId) invalidateWorkspaceMembers(workspaceId);
    return membersQuery.refetch();
  };

  const refresh = () => {
    void reload();
  };

  /** `changing` keeps the name when the last role goes. The roles come from the query. */
  const changingRow = $derived(rows.find(row => row.actorId === changing.shown?.actorId));
  const addingRow = $derived(rows.find(row => row.actorId === addingApp.shown?.id));

  const invitationsQuery = createQuery(() => invitationQueries.list(workspaceId));

  const zoneContext: WorkspaceMembersContext = $derived({
    workspaceId: workspaceId ?? '',
    workspaceName,
    canManage,
    memberCount: peopleCount,
    openInvitationCount: invitationsQuery.data?.length ?? 0,
    refreshMembers: refresh,
  });

  const openMember = (row: MemberRow) =>
    navigateTo(`${routePathname()}/${encodeURIComponent(row.actorId)}`);

  /** The add action of the tab: the people get the dialog, an app gets the row that chooses it. */
  const startAdd = () => {
    if (tab === 'apps') choosingApp = true;
    else addOpen = true;
  };

  /** The empty card of the invitations opens the dialog of the people, on each tab. */
  const invite = $derived(showAdd && canManage ? () => (addOpen = true) : undefined);

  // `?add`: the "+" of the sidebar and the "Add members" of the search bar.
  onOpenRequest('add', () => {
    if (showAdd && canManage) addOpen = true;
    // The link of the sidebar does not know what an extension hides on this page.
    else toast.info(t(membershipMessages.addNotHere), { description: t(askAdminOf(workspaceName)) });
  });

  const searching = $derived(search.trim() !== '');
  const emptyTitle = $derived(tab === 'apps' ? t(membershipMessages.appsEmpty) : undefined);
  const emptyAction = $derived(
    showAdd && canManage
      ? { label: t(membershipMessages.addMembers), onSelect: startAdd }
      : undefined,
  );

  /** The tab Apps adds an app to the workspace: the dialog of the page of the apps. */
  const canCreateApp = $derived(can(Permission.CREATE_APP, target));
  const lists = $derived(!!membersQuery.data && shown.length > 0 && !searching);

  const SEARCH_ID = 'members-search';
  const clearSearch = () => {
    search = '';
    document.getElementById(SEARCH_ID)?.focus();
  };
</script>

{#snippet noMatch()}
  <EmptyState
    size="compact"
    icon={SearchXIcon}
    title={t(membershipMessages.noMemberMatches)}
    description={t(membershipMessages.noMemberMatchesHint)}
    action={{ label: t(membershipMessages.clearSearch), icon: XIcon, onSelect: clearSearch }}
  />
{/snippet}

{#snippet actions()}
  <WidgetZone point={membershipPoints.workspaceActions} context={zoneContext}>
    {#if showAdd}
      <span class="contents" data-tour="members-add">
        <PageAction
          label={t(membershipMessages.addMembers)}
          allowed={canManage}
          deniedReason={t(membershipMessages.workspaceNewDenied)}
          variant={addAction.variant}
          onclick={startAdd}
        />
      </span>
    {/if}
  </WidgetZone>
{/snippet}

{#if !workspaceId}
  <div class="flex h-full items-center justify-center">
    <p class="text-sm text-muted-foreground">{t(membershipMessages.selectAnWorkspace)}</p>
  </div>
{:else}
  <PageFrame data-tour="members">
    <PageHeader
      title={t(membershipMessages.members)}
      description={t(workspaceBlurb(workspaceName, workspaceName))}
      pinned={actions}
    />

    <div class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
      <SearchField
        id={SEARCH_ID}
        bind:value={search}
        placeholder={t(membershipMessages.searchMembers)}
        label={t(membershipMessages.searchMembers)}
        shortcut
      />
      <SegmentedControl
        value={tab}
        options={tabOptions}
        onChange={next => (tab = next)}
        aria-label={t(membershipMessages.memberKind)}
      />
    </div>

    {#if choosingApp}
      <ChooseActorRow
        choices={appChoices}
        loading={appsQuery.isLoading || membersQuery.isLoading}
        failed={!!failure || isLoadFailed(appsQuery)}
        onChoose={app => {
          addingApp.open(app);
          choosingApp = false;
        }}
        onCancel={() => (choosingApp = false)}
      />
    {/if}

    {#if failure}
      <ErrorState {...failure} />
    {:else}
      <!-- The fade is here: after an error, the table in its nested block would come with none. -->
      <div in:enter {@attach keepHeight(() => membersQuery.data?.length)}>
        <MembersTable
          rows={shown}
          isLoading={membersQuery.isLoading}
          {userFor}
          selfId={meQuery.data?.id}
          {canManage}
          onOpen={openMember}
          onChangeRoles={changing.open}
          onRemove={askToRemove}
          {emptyTitle}
          {emptyAction}
          emptyHint={canManage ? undefined : t(askAdminOf(workspaceName))}
          noMatch={searching ? noMatch : undefined}
        />
        {#if tab === 'apps'}
          <AddRow
            label={t(membershipMessages.addApp)}
            shown={lists && canCreateApp}
            href={workspaceUrl(workspace.slug ?? '', 'apps?add')}
          />
        {:else}
          <AddRow
            label={t(membershipMessages.addMembers)}
            shown={lists && showAdd && canManage}
            onclick={() => (addOpen = true)}
          />
          {#if membersQuery.isLoading && showAdd && canManage}
            <!-- The room of the add row: the parts under the list do not move when it loads. -->
            <div class="h-16" aria-hidden="true"></div>
          {/if}
        {/if}
      </div>
    {/if}

    <!-- Under a table that loads, these parts load too but do not show: the rows would move them. -->
    <div
      class={cn(
        'flex flex-col gap-4 transition-opacity duration-200 motion-reduce:transition-none',
        membersQuery.isLoading && !failure && 'invisible opacity-0',
      )}
    >
      {#await loadPendingInvitations() then { default: PendingInvitations }}
        <PendingInvitations {workspaceId} onInvite={invite} />
      {/await}

      <WidgetZone point={membershipPoints.workspaceSection} context={zoneContext} />
    </div>

    <AddMembersDialog
      open={addOpen}
      onOpenChange={open => (addOpen = open)}
      {workspaceId}
      {workspaceName}
      {candidates}
      canBrowse={canListUsers}
      membersFailed={!!failure}
      onAdded={refresh}
    />

    <ChangeRolesDialog
      open={changing.current !== null}
      actorId={changing.shown?.actorId ?? ''}
      holder={changing.shown?.tab}
      name={changing.shown?.name ?? ''}
      scopeName={workspaceName}
      roles={changingRow?.workspaceRoles ?? []}
      otherRoles={changingRow?.projectRoles ?? []}
      {workspaceId}
      object={workspaceRef(workspaceId)}
      onClose={changing.close}
      onChanged={reload}
    />

    <!-- Not before the members load: it would show a role that the app has as a role to give. -->
    <ChangeRolesDialog
      open={addingApp.current !== null && !!membersQuery.data}
      actorId={addingApp.shown?.id ?? ''}
      holder="apps"
      name={addingApp.shown?.name ?? ''}
      scopeName={workspaceName}
      roles={addingRow?.workspaceRoles ?? []}
      otherRoles={addingRow?.projectRoles ?? []}
      {workspaceId}
      object={workspaceRef(workspaceId)}
      onClose={addingApp.close}
      onChanged={reload}
      onOutside={() => {
        outside.open(addingApp.shown?.name ?? '');
        addingApp.close();
      }}
    />

    <AppOutsideDialog
      open={outside.current !== null}
      name={outside.shown ?? ''}
      {workspaceName}
      onClose={outside.close}
    />

    <LastOwnerDialog
      open={lastOwner.current !== null}
      name={lastOwner.shown ?? ''}
      {workspaceName}
      onClose={lastOwner.close}
    />

    <RemoveMemberDialog
      open={removing.current !== null}
      row={removing.shown}
      {workspaceId}
      {workspaceName}
      onClose={removing.close}
      onRemoved={refresh}
    />
  </PageFrame>
{/if}
