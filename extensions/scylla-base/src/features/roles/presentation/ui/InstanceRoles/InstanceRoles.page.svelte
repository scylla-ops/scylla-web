<script lang="ts">
  import { can, Permission } from '@platform/authz';
  import { navigateTo, routePathname } from '@scylla/core-sdk';
  import { PageAction, PageFrame, PageHeader } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { rolesMessages } from '../../messages/roles.messages.ts';
  import RolesList from '../components/RolesList.svelte';
</script>

{#snippet newRole()}
  {#if can(Permission.MANAGE_ROLES)}
    <PageAction
      label={t(rolesMessages.newRole)}
      onclick={() => navigateTo(`${routePathname()}/new`)}
    />
  {/if}
{/snippet}

<PageFrame>
  <PageHeader
    title={t(rolesMessages.roles)}
    description={t(rolesMessages.instanceHint)}
    pinned={newRole}
  />
  <RolesList />
</PageFrame>
