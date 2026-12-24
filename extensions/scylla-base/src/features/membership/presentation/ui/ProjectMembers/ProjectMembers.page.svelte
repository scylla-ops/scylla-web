<script lang="ts">
  import InfoIcon from '@lucide/svelte/icons/info';
  import UsersRoundIcon from '@lucide/svelte/icons/users-round';
  import { can, Permission } from '@platform/authz';
  import { contextStore, onOpenRequest } from '@platform/context';
  import {
    createQuery,
    navigateTo,
    routePathname,
    WidgetZone,
  } from '@scylla/core-sdk';
  import { accessQueries, projectRef } from '@base/features/access';
  import { appQueries } from '@base/features/apps';
  import { userQueries } from '@base/features/user';
  import {
    CARD_LAYOUT_WIDTH_PX,
    AddRow,
    enter,
    EmptyState,
    ErrorState,
    ListSkeleton,
    PageAction,
    PageFrame,
    PageHeader,
  } from '@scylla/ui';
  import { createCompactContainer, createDialogTarget } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import {
    Badge,
    Button,
    Table,
    TableBody,
    TableCell,
    TableFrame,
    TableHead,
    TableHeader,
    TableRow,
    TABLE_NAME_COLUMN_CLASS,
  } from '@scylla/ui/primitives';
  import { toRune } from '@scylla/ui/stores';
  import { cn } from '@scylla/ui/utils';
  import { askAdminOf } from '@shared/presentation/messages/ask-admin.messages.ts';
  import { Identity } from '@shared/presentation/ui';
  import { isLoadFailed, titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import {
    membershipPoints,
    type ProjectMembersContext,
  } from '@base/features/membership/presentation/membership.points.ts';
  import {
    changeIn,
    membershipMessages,
    projectRuleTitle,
  } from '../../messages/membership.messages.ts';
  import { appChoice, memberChoice } from '../../presenters/actor-choice.presenter.ts';
  import { memberRoleName } from '../../presenters/member-role-name.ts';
  import {
    buildProjectMemberRows,
    memberProfile,
    type ProjectMemberRow,
  } from '../../presenters/member-rows.presenter.ts';
  import ChangeRolesDialog from '../components/ChangeRolesDialog/ChangeRolesDialog.svelte';
  import ChooseActorRow from '../components/ChooseActorRow/ChooseActorRow.svelte';
  import { MEMBER_CARD_CLASS, PROJECT_MEMBER_SKELETON_CARD } from '../components/member-card.ts';
  import ScopeLabel from '../components/ScopeLabel.svelte';

  let { projectId }: { projectId?: string } = $props();

  // In a narrow frame, the roles have the room of the longest one, and a long name takes two lines.
  const NAME_COLUMN_CLASS = `${TABLE_NAME_COLUMN_CLASS} @max-3xl:w-[29%]`;
  const ROLES_COLUMN_CLASS = '@max-3xl:w-[34%] @max-3xl:max-w-0';

  interface Changing {
    actorId: string;
    name: string;
    holder: 'people' | 'apps';
  }

  /** Cards in a narrow box (a phone, or a tablet with its sidebar), where the table would scroll. */
  const layout = createCompactContainer(CARD_LAYOUT_WIDTH_PX);

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id);
  const workspaceName = $derived(context().workspace.name ?? '');
  const target = $derived({
    projectId: projectId ?? undefined,
    workspaceId: workspaceId ?? undefined,
  });

  const canManage = $derived(can(Permission.MANAGE_PROJECT_GRANTS, target));
  const object = $derived(projectId ? projectRef(projectId) : null);

  const projectName = $derived(context().project.name ?? '');

  const membersQuery = createQuery(() =>
    accessQueries.members(object, { enabled: can(Permission.LIST_PROJECT_MEMBERS, target) }),
  );
  const rows = $derived(buildProjectMemberRows(membersQuery.data ?? []));
  const failure = $derived(titledLoadFailureOf(membersQuery, membershipMessages.membersLoadError));

  const changing = createDialogTarget<Changing>();
  /** The row that chooses a member shows. */
  let adding = $state(false);
  // `?add`: the "+" of the sidebar and the "Add members to this project" of the search bar.
  onOpenRequest('add', () => {
    if (canManage) adding = true;
  });

  const appsQuery = createQuery(() => {
    const query = appQueries.list(workspaceId ?? '');
    return { ...query, enabled: query.enabled && adding };
  });

  const usersQuery = createQuery(() =>
    userQueries.list({ enabled: adding && can(Permission.LIST_USERS) }),
  );
  const meQuery = createQuery(() => userQueries.me());

  /**
   * A person with a role in the workspace, or an app of the workspace, with no role here yet. With
   * no list of the members, the page cannot say who has none.
   */
  const candidates = $derived([
    ...rows
      .filter(row => row.inheritedOnly)
      .map(row => memberChoice(row, usersQuery.data?.items.find(user => user.id === row.actorId))),
    ...(membersQuery.data ? (appsQuery.data ?? []) : [])
      .filter(app => !rows.some(row => row.actorId === app.id))
      .map(appChoice),
  ]);

  const startChange = (id: string, name: string) => {
    const row = rows.find(one => one.actorId === id);
    changing.open({ actorId: id, name, holder: row?.tab ?? 'apps' });
  };

  const changingRoles = $derived(rows.find(row => row.actorId === changing.shown?.actorId)?.roles ?? []);

  const refresh = () => {
    void membersQuery.refetch();
  };

  const zoneContext: ProjectMembersContext = $derived({
    workspaceId: workspaceId ?? '',
    projectId: projectId ?? '',
    canManage,
    memberCount: rows.length,
    refreshMembers: refresh,
  });

  const slug = $derived(routePathname().split('/')[1] ?? '');
  // The members of the workspace need their own permission: without it, the row has no link.
  const canSeeWorkspace = $derived(can(Permission.LIST_WORKSPACE_MEMBERS));
  const openChange = () => navigateTo(`/${slug}/access/members`);
</script>

{#snippet actions()}
  <WidgetZone point={membershipPoints.projectActions} context={zoneContext}>
    <PageAction
      label={t(membershipMessages.addMembers)}
      allowed={canManage}
      deniedReason={t(membershipMessages.projectNewDenied)}
      onclick={() => (adding = true)}
    />
  </WidgetZone>
{/snippet}

{#snippet identity(row: ProjectMemberRow)}
  <Identity
    profile={memberProfile(row)}
    kind={row.kind}
    self={row.actorId === meQuery.data?.id}
  />
{/snippet}

{#snippet roles(row: ProjectMemberRow)}
  <div class="flex min-w-0 flex-wrap gap-1.5">
    {#each row.roles as role (`${role.scopeKind}-${role.role}`)}
      <Badge variant="secondary" class="max-w-full">
        <span class="-my-px truncate py-px" data-hint={memberRoleName(role)}>{memberRoleName(role)}</span>
      </Badge>
    {/each}
  </div>
{/snippet}

{#snippet scopes(row: ProjectMemberRow)}
  <div class="flex min-w-0 flex-wrap gap-x-3 gap-y-1.5">
    {#each row.scopes as scope (scope.scopeKind)}
      <ScopeLabel kind={scope.scopeKind} id={scope.scopeId} name={scope.scopeName} />
    {/each}
  </div>
{/snippet}

{#snippet change(row: ProjectMemberRow)}
  {#if row.inheritedOnly && canSeeWorkspace}
    <Button variant="ghost" size="sm" class="max-w-full min-w-0" onclick={openChange}>
      <span class="truncate">{t(changeIn(workspaceName))}</span>
    </Button>
  {:else if canManage && !row.inheritedOnly}
    <Button variant="ghost" size="sm" onclick={() => startChange(row.actorId, row.name)}>
      {t(membershipMessages.changeRoles)}
    </Button>
  {/if}
{/snippet}

{#snippet card(row: ProjectMemberRow)}
  <article class={cn(MEMBER_CARD_CLASS, row.inheritedOnly && 'bg-muted/50')}>
    {@render identity(row)}
    {@render roles(row)}
    <!-- The height of the button stays with no button: each card has the same one. -->
    <div class="flex min-h-7 items-center justify-between gap-2 *:min-w-0">
      {@render scopes(row)}
      {@render change(row)}
    </div>
  </article>
{/snippet}

{#snippet tableRow(row: ProjectMemberRow)}
  <TableRow class={cn('h-14', row.inheritedOnly && '[&>td]:bg-muted/50')}>
    <TableCell class={NAME_COLUMN_CLASS}>{@render identity(row)}</TableCell>
    <TableCell class={cn('whitespace-normal', ROLES_COLUMN_CLASS)}>
      {@render roles(row)}
    </TableCell>
    <TableCell class="whitespace-normal">{@render scopes(row)}</TableCell>
    <TableCell class="pl-0 text-right">{@render change(row)}</TableCell>
  </TableRow>
{/snippet}

{#if projectId}
  <PageFrame {@attach layout.measure}>
    <PageHeader
      title={t(membershipMessages.members)}
      description={t(membershipMessages.projectBlurb)}
      pinned={actions}
    />

    {#if adding}
      <ChooseActorRow
        choices={candidates}
        loading={appsQuery.isLoading || membersQuery.isLoading}
        failed={!!failure || isLoadFailed(appsQuery)}
        onChoose={choice => {
          startChange(choice.id, choice.name);
          adding = false;
        }}
        onCancel={() => (adding = false)}
      />
    {/if}

    {#if failure}
      <ErrorState {...failure} />
    {:else if membersQuery.isLoading}
      <ListSkeleton
        variant="table"
        rows={3}
        class="gap-3"
        rowClass={PROJECT_MEMBER_SKELETON_CARD}
      />
    {:else if rows.length === 0}
      <EmptyState
        icon={UsersRoundIcon}
        title={t(membershipMessages.projectEmpty)}
        description={canManage ? undefined : t(askAdminOf(workspaceName))}
        action={canManage && !adding
          ? { label: t(membershipMessages.addMembers), onSelect: () => (adding = true) }
          : undefined}
      />
    {:else}
      <!-- The fade is here: in a nested block, the cards or the table would come with none. -->
      <div in:enter>
        {#if layout.isCompact}
          <div class="flex flex-col gap-3">
            {#each rows as row (row.actorId)}
              {@render card(row)}
            {/each}
          </div>
        {:else}
          <TableFrame class="@container">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead class={NAME_COLUMN_CLASS}>{t(membershipMessages.member)}</TableHead>
                  <TableHead class={ROLES_COLUMN_CLASS}>{t(membershipMessages.rolesHere)}</TableHead>
                  <TableHead>{t(membershipMessages.comesFrom)}</TableHead>
                  <TableHead class="w-40">
                    <span class="sr-only">{t(membershipMessages.columnActions)}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {#each rows as row (row.actorId)}
                  {@render tableRow(row)}
                {/each}
              </TableBody>
            </Table>
          </TableFrame>
        {/if}
        <AddRow
          label={t(membershipMessages.addMembers)}
          shown={canManage && !adding}
          onclick={() => (adding = true)}
        />
      </div>

      <aside class="flex gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
        <InfoIcon class="mt-0.5 size-4 shrink-0 text-primary" />
        <div class="min-w-0">
          <p class="text-sm font-medium">{t(projectRuleTitle(workspaceName))}</p>
          <p class="mt-1 text-xs text-muted-foreground">{t(membershipMessages.projectRuleHint)}</p>
        </div>
      </aside>
    {/if}

    <WidgetZone point={membershipPoints.projectSection} context={zoneContext} />

    {#if object && workspaceId}
      <ChangeRolesDialog
        open={changing.current !== null}
        actorId={changing.shown?.actorId ?? ''}
        holder={changing.shown?.holder}
        name={changing.shown?.name ?? ''}
        scopeName={projectName}
        roles={changingRoles.filter(role => role.scopeKind === 'project')}
        otherRoles={changingRoles.filter(role => role.scopeKind === 'workspace')}
        {workspaceId}
        {object}
        onClose={changing.close}
        onChanged={() => membersQuery.refetch()}
      />
    {/if}
  </PageFrame>
{/if}
