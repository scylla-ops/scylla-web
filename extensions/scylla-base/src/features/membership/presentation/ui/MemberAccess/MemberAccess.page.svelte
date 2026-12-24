<script lang="ts">
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import { can, Permission } from '@platform/authz';
  import { contextStore } from '@platform/context';
  import {
    createQuery,
    isRetrying,
    navigateTo,
    routeParams,
    routePathname,
  } from '@scylla/core-sdk';
  import {
    accessQueries,
    projectRef,
    workspaceRef,
    type ObjectRef,
  } from '@base/features/access';
  import { projectQueries } from '@base/features/project';
  import { roleQueries } from '@base/features/roles';
  import { userQueries } from '@base/features/user';
  import { enter, ErrorState, PageAction, PageFrame, PageHeader, SearchSelect } from '@scylla/ui';
  import { createDialogTarget } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { Skeleton } from '@scylla/ui/primitives';
  import { toRune } from '@scylla/ui/stores';
  import { isLoadFailed, titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { IdentityAvatar, IdentityBadge, identityKindOf } from '@shared/presentation/ui';
  import {
    effectiveHint,
    membershipMessages,
    projectOption,
    whatCanDo,
    workspaceOption,
  } from '../../messages/membership.messages.ts';
  import { memberProfile } from '../../presenters/member-rows.presenter.ts';
  import { setMemberCrumbName } from '../../member-crumb.state.svelte.ts';
  import ChangeRolesDialog from '../components/ChangeRolesDialog/ChangeRolesDialog.svelte';
  import EffectiveAccessTable from '../components/EffectiveAccessTable/EffectiveAccessTable.svelte';
  import MemberRolesCard from '../components/MemberRolesCard/MemberRolesCard.svelte';
  import MemberAccessSkeleton from './MemberAccessSkeleton.svelte';

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id);
  const workspaceName = $derived(context().workspace.name ?? '');
  const actorId = $derived(routeParams().actorId ?? '');
  const listUrl = $derived(routePathname().split('/').slice(0, -1).join('/'));
  const slug = $derived(routePathname().split('/')[1] ?? '');

  const projectsQuery = createQuery(() => ({
    ...projectQueries.lookup(workspaceId ?? ''),
    enabled: !!workspaceId,
  }));
  const projects = $derived(projectsQuery.data?.items ?? []);

  /** Empty: the workspace itself. */
  let scopeId = $state('');
  /** Not a project id, and not empty: Enter does not pick an option with an empty value. */
  const WORKSPACE_SCOPE = 'workspace';
  const scopeChoices = $derived([
    { value: WORKSPACE_SCOPE, label: t(workspaceOption(workspaceName)) },
    ...projects.map(project => ({ value: project.id, label: t(projectOption(project.name)) })),
  ]);
  const object = $derived<ObjectRef | null>(
    scopeId ? projectRef(scopeId) : workspaceId ? workspaceRef(workspaceId) : null,
  );
  const scopeName = $derived(
    scopeId ? (projects.find(project => project.id === scopeId)?.name ?? '') : workspaceName,
  );

  const accessQuery = createQuery(() => accessQueries.memberAccess(actorId, object));
  const catalogQuery = createQuery(() => roleQueries.catalog());
  const meQuery = createQuery(() => userQueries.me());
  const member = $derived(accessQuery.data?.member);
  const failed = $derived(isLoadFailed(accessQuery));
  const loading = $derived(!accessQuery.data && !failed);
  const kind = $derived(member ? identityKindOf(member) : 'person');
  const self = $derived(!!member && member.actorId === meQuery.data?.id);
  const retrying = $derived(isRetrying(accessQuery));
  const catalogFailure = $derived(
    titledLoadFailureOf(catalogQuery, membershipMessages.permissionsLoadError),
  );

  const name = $derived(member?.displayName ?? '');
  $effect(() => {
    setMemberCrumbName(name || undefined);
    return () => setMemberCrumbName(undefined);
  });

  const canManage = $derived(
    workspaceId ? can(Permission.MANAGE_WORKSPACE_GRANTS, { workspaceId }) : false,
  );
  /** The server gives no member when the last role goes: this keeps the name in the dialog. */
  const changing = createDialogTarget<{ name: string; holder: 'people' | 'apps' }>();
  const workspaceRoles = $derived(
    (member?.roles ?? []).filter(role => role.scopeKind === 'workspace'),
  );

  const closeChange = () => {
    changing.close();
    if (!member) navigateTo(listUrl);
  };
</script>

{#snippet avatar()}
  {#if member}
    <IdentityAvatar profile={memberProfile({ ...member, name })} {kind} {self} size={48} />
  {:else if loading}
    <Skeleton class="size-12 rounded-full" />
  {/if}
{/snippet}

{#snippet badge()}
  {#if member}<IdentityBadge profile={memberProfile({ ...member, name })} {kind} {self} />{/if}
{/snippet}

{#snippet actions()}
  {#if member && canManage}
    <PageAction
      label={t(membershipMessages.changeRoles)}
      icon={PencilIcon}
      onclick={() =>
        changing.open({ name, holder: member.actorKind === 'user' ? 'people' : 'apps' })}
    />
  {/if}
{/snippet}

<PageFrame>
  <PageHeader
    {loading}
    title={member ? name : t(membershipMessages.member)}
    leading={avatar}
    badges={badge}
    description={member ? t(whatCanDo(name)) : undefined}
    pinned={actions}
  />

  {#if loading}
    <MemberAccessSkeleton />
  {:else if !member}
    <!-- No retry when the read gave no member: a new read gives the same answer. -->
    <ErrorState
      message={t(membershipMessages.memberNotFound)}
      onRetry={failed ? () => void accessQuery.refetch() : undefined}
      retrying={failed && retrying}
    />
  {:else}
    <!-- One part fades in: the roles and the access start with it, so their own enter motion
      does not play. -->
    <div in:enter>
      {#key member.actorId}
        <div class="grid grid-cols-1 items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <MemberRolesCard roles={member.roles} workspaceId={workspaceId ?? undefined} {workspaceName} />

          <section class="overflow-hidden rounded-2xl border bg-card">
            <div class="flex items-start justify-between gap-4 p-5">
              <div>
                <h2 class="text-xl">{t(membershipMessages.effectiveAccess)}</h2>
                <p class="mt-1 text-xs text-muted-foreground">
                  {t(effectiveHint(scopeName))}
                </p>
              </div>
              <SearchSelect
                class="w-56"
                options={scopeChoices}
                value={scopeId || WORKSPACE_SCOPE}
                onValueChange={next => (scopeId = next === WORKSPACE_SCOPE ? '' : next)}
                loading={projectsQuery.isLoading}
                aria-label={t(membershipMessages.scope)}
              />
            </div>
            <EffectiveAccessTable
              areas={catalogQuery.data}
              failure={catalogFailure}
              level={scopeId ? 'project' : 'workspace'}
              scopeId={scopeId || (workspaceId ?? '')}
              {scopeName}
              sources={accessQuery.data?.sources ?? new Map()}
              holder={member.actorKind === 'user' ? 'people' : 'apps'}
              {slug}
            />
          </section>
        </div>
      {/key}
    </div>
  {/if}

  {#if workspaceId}
    <ChangeRolesDialog
      open={changing.current !== null}
      {actorId}
      holder={changing.shown?.holder}
      name={changing.shown?.name ?? ''}
      scopeName={workspaceName}
      roles={workspaceRoles}
      otherRoles={(member?.roles ?? []).filter(role => role.scopeKind === 'project')}
      {workspaceId}
      object={workspaceRef(workspaceId)}
      onClose={closeChange}
      onChanged={() => accessQuery.refetch()}
    />
  {/if}
</PageFrame>
