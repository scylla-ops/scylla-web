<script lang="ts">
  import ShieldPlusIcon from '@lucide/svelte/icons/shield-plus';
  import { createQuery, isRetrying, navigateTo, routePathname } from '@scylla/core-sdk';
  import { AddRow, EmptyState, enter } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { Skeleton, Table, TableBody } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import type { RoleEntity } from '../../../domain/entities/role.entity.ts';
  import { rolesMessages, workspaceRolesTitle } from '../../messages/roles.messages.ts';
  import { sortRoles, type RoleSort } from '../../presenters/roles-list.presenter.ts';
  import { roleName } from '../../role-labels.ts';
  import { canSeeRoleHolders, roleQueries } from '../../roles.queries.ts';
  import RoleRow from './RoleRow.svelte';
  import RolesLoadError from './RolesLoadError.svelte';
  import RolesTableHeader from './RolesTableHeader.svelte';
  import { ROLE_HEADER_ROW_PX, ROLE_SKELETON_ROW_PX } from './roles-table.ts';

  interface Props {
    workspaceId: string;
    workspaceName: string;
    /** Opens what the "New role" button of the page opens. Unset without the permission. */
    onNew?: () => void;
  }

  let { workspaceId, workspaceName, onNew }: Props = $props();

  const rolesQuery = createQuery(() => ({
    ...roleQueries.list(workspaceId),
    meta: { showsOwnError: true },
    retry: false,
  }));
  // The list works without the catalog: only the summary of the permissions is missing.
  const catalogQuery = createQuery(() => ({
    ...roleQueries.catalog(),
    meta: { toastsLoadError: true },
  }));
  const rolesRetrying = $derived(isRetrying(rolesQuery));
  const loadFailed = $derived(isLoadFailed(rolesQuery));
  const loading = $derived((rolesQuery.isLoading || catalogQuery.isLoading) && !loadFailed);

  let sort = $state<RoleSort>('none');

  const roles = $derived(rolesQuery.data ?? []);
  const areas = $derived(catalogQuery.data);
  const canSeeHolders = $derived(canSeeRoleHolders(workspaceId));
  const own = $derived(
    sortRoles(
      roles.filter(role => role.workspaceId === workspaceId),
      sort,
      roleName,
    ),
  );
  const others = $derived(
    sortRoles(
      roles.filter(role => role.workspaceId !== workspaceId),
      sort,
      roleName,
    ),
  );

  const open = (key: string) => navigateTo(`${routePathname()}/${encodeURIComponent(key)}`);
</script>

{#snippet rows(list: readonly RoleEntity[])}
  <!-- The table fades in as one part: its rows have no motion of their own here. -->
  <div class="relative overflow-x-auto p-1.5" in:enter>
    <Table class="min-w-[640px] table-fixed">
      <RolesTableHeader {sort} onSortChange={next => (sort = next)} />
      <TableBody>
        {#each list as role (role.key)}
          <RoleRow {role} {areas} {workspaceId} {canSeeHolders} onOpen={open} />
        {/each}
      </TableBody>
    </Table>
  </div>
{/snippet}

<!-- The rows of a section that loads, in the box of its table: the header, then the roles. The
     sections load as one: only the first is `announced`. It has the height of the empty state of a workspace with no own
     role. -->
{#snippet loadingRows(count: number, announced: boolean)}
  <div
    class={cn('flex flex-col gap-0.5 p-1.5', announced && 'min-h-48')}
    data-part="roles-section-skeleton"
    {...announced
      ? { role: 'status', 'aria-busy': 'true', 'aria-label': t(rolesMessages.loading) }
      : { 'aria-hidden': 'true' }}
  >
    <Skeleton class="w-full rounded-[10px]" style="height: {ROLE_HEADER_ROW_PX}px" />
    {#each Array.from({ length: count }) as _, index (index)}
      <Skeleton class="w-full rounded-[10px]" style="height: {ROLE_SKELETON_ROW_PX}px" />
    {/each}
  </div>
{/snippet}

{#if loadFailed}
  <RolesLoadError
    error={rolesQuery.error}
    onRetry={() => void rolesQuery.refetch()}
    retrying={rolesRetrying}
  />
{:else}
  <!-- The frames and the titles of the sections read no data: they show while the roles load. -->
  <section class="overflow-hidden rounded-2xl border bg-card">
    <div class="p-5">
      <h2>{t(workspaceRolesTitle(workspaceName))}</h2>
      <p class="mt-1 text-xs text-muted-foreground">{t(rolesMessages.ownRolesHint)}</p>
    </div>
    {#if loading}
      {@render loadingRows(2, true)}
    {:else if own.length > 0}
      {@render rows(own)}
      <div class="px-1.5 pb-1.5">
        <AddRow label={t(rolesMessages.newRole)} shown={!!onNew} onclick={onNew} />
      </div>
    {:else}
      <EmptyState
        size="compact"
        icon={ShieldPlusIcon}
        title={t(rolesMessages.noCustomRoles)}
        description={t(rolesMessages.noCustomRolesHint)}
        action={onNew ? { label: t(rolesMessages.newRole), onSelect: onNew } : undefined}
      />
    {/if}
  </section>

  <section class="overflow-hidden rounded-2xl border bg-card">
    <div class="p-5">
      <h2>{t(rolesMessages.fromInstance)}</h2>
      <p class="mt-1 text-xs text-muted-foreground">{t(rolesMessages.fromInstanceHint)}</p>
    </div>
    {#if loading}
      {@render loadingRows(5, false)}
    {:else}
      {@render rows(others)}
    {/if}
  </section>
{/if}
