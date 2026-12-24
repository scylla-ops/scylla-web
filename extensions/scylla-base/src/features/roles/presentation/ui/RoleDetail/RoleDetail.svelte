<script lang="ts">
  import CopyIcon from '@lucide/svelte/icons/copy';
  import { can, Permission } from '@platform/authz';
  import { createQuery, navigateTo, routeParams, routePathname } from '@scylla/core-sdk';
  import { ErrorState, PageAction, PageFrame, PageHeader } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { rolesMessages } from '../../messages/roles.messages.ts';
  import { roleDescription, roleName } from '../../role-labels.ts';
  import { setRoleCrumbName } from '../../role-crumb.state.svelte.ts';
  import { canSeeRoleHolders, roleQueries } from '../../roles.queries.ts';
  import RoleEditor from '../RoleEditor/RoleEditor.svelte';
  import LevelTag from '../components/LevelTag.svelte';
  import OriginTag from '../components/OriginTag.svelte';
  import RoleDetailSkeleton from './RoleDetailSkeleton.svelte';
  import RoleReadOnly from './RoleReadOnly.svelte';

  let { workspaceId }: { workspaceId?: string } = $props();

  const key = $derived(routeParams().roleKey ?? '');
  const listUrl = $derived(routePathname().split('/').slice(0, -1).join('/'));

  const roleQuery = createQuery(() => ({
    ...roleQueries.byKey(key, workspaceId),
    enabled: key.length > 0,
  }));
  // Read with the role: the page of the role shows its table at once.
  createQuery(() => roleQueries.catalog());
  const role = $derived(roleQuery.data);
  // The server refuses a role that does not exist, as it refuses one that the reader cannot see.
  const failure = $derived(
    titledLoadFailureOf(roleQuery, rolesMessages.roleLoadError, {
      message: rolesMessages.notFound,
      codes: ['NOT_FOUND', 'PERMISSION_DENIED'],
    }),
  );

  $effect(() => {
    setRoleCrumbName(role ? roleName(role) : undefined);
    return () => setRoleCrumbName(undefined);
  });

  const editable = $derived(
    role !== undefined &&
      !role.builtin &&
      (workspaceId
        ? role.workspaceId === workspaceId && can(Permission.MANAGE_WORKSPACE_ROLES, { workspaceId })
        : can(Permission.MANAGE_ROLES)),
  );
  const canManage = $derived(
    workspaceId ? can(Permission.MANAGE_WORKSPACE_ROLES, { workspaceId }) : can(Permission.MANAGE_ROLES),
  );
  const duplicateUrl = $derived(
    canManage ? `${listUrl}/new?from=${encodeURIComponent(key)}` : undefined,
  );
  const canSeeHolders = $derived(canSeeRoleHolders(workspaceId));
</script>

{#snippet badges()}
  {#if role}
    <LevelTag level={role.level} />
    <OriginTag builtin={role.builtin} />
  {/if}
{/snippet}

{#snippet duplicate()}
  {#if role && duplicateUrl}
    <PageAction
      variant="outline"
      icon={CopyIcon}
      label={t(rolesMessages.duplicate)}
      onclick={() => navigateTo(duplicateUrl)}
    />
  {/if}
{/snippet}

{#if role && editable}
  {#key role.key}
    <RoleEditor {role} {listUrl} {workspaceId} />
  {/key}
{:else}
  <PageFrame>
    <PageHeader
      loading={!role && !failure}
      title={role ? roleName(role) : t(rolesMessages.role)}
      {badges}
      description={role ? roleDescription(role) : undefined}
      pinned={duplicate}
    />
    {#if failure}
      <ErrorState {...failure} />
    {:else if role}
      <RoleReadOnly {role} {listUrl} {workspaceId} {canSeeHolders} />
    {:else}
      <RoleDetailSkeleton />
    {/if}
  </PageFrame>
{/if}
