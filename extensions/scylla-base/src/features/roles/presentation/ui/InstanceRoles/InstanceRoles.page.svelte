<script lang="ts">
  import { can, Permission } from '@platform/authz';
  import { navigateTo, routePathname } from '@scylla/core-sdk';
  import { PageAction, PageFrame, PageHeader } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { rolesMessages } from '../../messages/roles.messages.ts';
  import RolesList from '../components/RolesList.svelte';

  const canManage = $derived(can(Permission.MANAGE_ROLES));
  const startNew = () => navigateTo(`${routePathname()}/new`);
</script>

{#snippet newRole()}
  {#if canManage}
    <PageAction label={t(rolesMessages.newRole)} onclick={startNew} />
  {/if}
{/snippet}

<PageFrame>
  <PageHeader
    title={t(rolesMessages.roles)}
    description={t(rolesMessages.instanceHint)}
    pinned={newRole}
  />
  <RolesList onNew={canManage ? startNew : undefined} />
</PageFrame>
