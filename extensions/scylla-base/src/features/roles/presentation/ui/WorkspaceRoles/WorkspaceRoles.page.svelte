<script lang="ts">
  import { authorizationSettled, can, Permission } from '@platform/authz';
  import { contextStore } from '@platform/context';
  import { navigateTo, routePathname } from '@scylla/core-sdk';
  import { PageAction, PageFrame, PageHeader } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { toRune } from '@scylla/ui/stores';
  import { rolesMessages, workspaceRolesHint } from '../../messages/roles.messages.ts';
  import RolesNoAccess from '../components/RolesNoAccess.svelte';
  import WorkspaceRolesList from '../components/WorkspaceRolesList.svelte';

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id);
  const workspaceName = $derived(context().workspace.name ?? '');
  const canManage = $derived(
    workspaceId ? can(Permission.MANAGE_WORKSPACE_ROLES, { workspaceId }) : false,
  );

  const newRole = () => navigateTo(`${routePathname()}/new`);
</script>

{#snippet newRoleAction()}
  <span class="contents" data-tour="role-new">
    <PageAction label={t(rolesMessages.newRole)} onclick={newRole} />
  </span>
{/snippet}

{#if workspaceId}
  <PageFrame>
    {#if canManage}
      <PageHeader
        title={t(rolesMessages.roles)}
        description={t(workspaceRolesHint(workspaceName, workspaceName))}
        pinned={newRoleAction}
      />
      <div class="contents" data-tour="roles-list">
        <WorkspaceRolesList {workspaceId} {workspaceName} onNew={newRole} />
      </div>
    {:else if !authorizationSettled()}
      <!-- The permissions of this workspace load: no refusal before the answer. -->
      <PageHeader title={t(rolesMessages.roles)} loading />
    {:else}
      <RolesNoAccess {workspaceId} {workspaceName} />
    {/if}
  </PageFrame>
{/if}
