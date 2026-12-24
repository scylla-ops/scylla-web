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
    AddRow,
    EmptyState,
    ErrorState,
    PageAction,
    PageFrame,
    PageHeader,
  } from '@scylla/ui';
  import { createDialogTarget } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import {
    Button,
    Skeleton,
    Table,
    TableBody,
    TableCell,
    TableFrame,
    TableHead,
    TableHeader,
    TableRow,
    TABLE_NAME_COLUMN_CLASS,
    TABLE_TEXT_COLUMN_CLASS,
  } from '@scylla/ui/primitives';
  import { toRune } from '@scylla/ui/stores';
  import { cn } from '@scylla/ui/utils';
  import { askAdminOf } from '@shared/presentation/messages/ask-admin.messages.ts';
  import { Identity } from '@shared/presentation/ui';
  import { isLoadFailed, loadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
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
  import { buildProjectMemberRows, memberProfile } from '../../presenters/member-rows.presenter.ts';
  import ChangeRolesDialog from '../components/ChangeRolesDialog/ChangeRolesDialog.svelte';
  import ChooseActorRow from '../components/ChooseActorRow/ChooseActorRow.svelte';
  import ScopeLabel from '../components/ScopeLabel.svelte';

  let { projectId }: { projectId?: string } = $props();

  interface Changing {
    actorId: string;
    name: string;
    holder: 'people' | 'apps';
  }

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
  const failure = $derived(loadFailureOf(membersQuery, membershipMessages.membersLoadError));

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

{#if projectId}
  <PageFrame>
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
      <div role="status" aria-busy="true" class="flex flex-col gap-2">
        {#each [0, 1, 2] as index (index)}
          <Skeleton class="h-14 w-full rounded-xl" />
        {/each}
      </div>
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
      <div>
        <TableFrame class="@container">
          <Table class="min-w-[640px]">
            <TableHeader>
              <TableRow>
                <TableHead class={TABLE_NAME_COLUMN_CLASS}>{t(membershipMessages.member)}</TableHead>
                <TableHead class={TABLE_TEXT_COLUMN_CLASS}>{t(membershipMessages.rolesHere)}</TableHead>
                <TableHead>{t(membershipMessages.comesFrom)}</TableHead>
                <TableHead class="w-40">
                  <span class="sr-only">{t(membershipMessages.columnActions)}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {#each rows as row (row.actorId)}
                <TableRow class={cn('h-14', row.inheritedOnly && '[&>td]:bg-muted/50')}>
                  <TableCell class={TABLE_NAME_COLUMN_CLASS}>
                    <Identity
                      profile={memberProfile(row)}
                      kind={row.kind}
                      self={row.actorId === meQuery.data?.id}
                    />
                  </TableCell>
                  <TableCell class={cn('whitespace-normal', TABLE_TEXT_COLUMN_CLASS)}>
                    <div class="flex flex-wrap gap-1.5">
                      {#each row.roles as role (`${role.scopeKind}-${role.role}`)}
                        <span
                          class="max-w-full truncate rounded-full border bg-muted px-2.5 py-0.5 text-xs font-medium"
                          title={memberRoleName(role)}
                        >
                          {memberRoleName(role)}
                        </span>
                      {/each}
                    </div>
                  </TableCell>
                  <TableCell class="whitespace-normal">
                    <div class="flex flex-wrap gap-x-3 gap-y-1.5">
                      {#each row.scopes as scope (scope.scopeKind)}
                        <ScopeLabel
                          kind={scope.scopeKind}
                          id={scope.scopeId}
                          name={scope.scopeName}
                        />
                      {/each}
                    </div>
                  </TableCell>
                  <TableCell class="pl-0 text-right">
                    {#if row.inheritedOnly && canSeeWorkspace}
                      <Button variant="ghost" size="sm" onclick={openChange}>
                        {t(changeIn(workspaceName))}
                      </Button>
                    {:else if canManage && !row.inheritedOnly}
                      <Button
                        variant="ghost"
                        size="sm"
                        onclick={() => startChange(row.actorId, row.name)}
                      >
                        {t(membershipMessages.changeRoles)}
                      </Button>
                    {/if}
                  </TableCell>
                </TableRow>
              {/each}
            </TableBody>
          </Table>
        </TableFrame>
        <AddRow
          label={t(membershipMessages.addMembers)}
          shown={canManage && !adding}
          onclick={() => (adding = true)}
        />
      </div>

      <aside class="flex gap-3 rounded-xl border border-primary/40 bg-primary/5 p-4">
        <InfoIcon class="mt-0.5 size-4 shrink-0 text-primary" />
        <div>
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
