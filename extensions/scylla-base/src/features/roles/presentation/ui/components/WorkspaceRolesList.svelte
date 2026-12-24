<script lang="ts">
  import ShieldPlusIcon from '@lucide/svelte/icons/shield-plus';
  import { createQuery, navigateTo, routePathname } from '@scylla/core-sdk';
  import { AddRow, EmptyState, enter } from '@scylla/ui';
  import { createCompactContainer } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { Skeleton, Table, TableBody } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import type { RoleEntity } from '../../../domain/entities/role.entity.ts';
  import { rolesMessages, workspaceRolesTitle } from '../../messages/roles.messages.ts';
  import { sortRoles, type RoleSort } from '../../presenters/roles-list.presenter.ts';
  import { roleName } from '../../role-labels.ts';
  import { canSeeRoleHolders, roleQueries } from '../../roles.queries.ts';
  import RoleRow from './RoleRow.svelte';
  import RolesLoadError from './RolesLoadError.svelte';
  import RolesSortButton from './RolesSortButton.svelte';
  import RolesTableHeader from './RolesTableHeader.svelte';
  import { ROLE_CARDS_BELOW_PX, ROLE_HEADER_ROW_PX, ROLE_SKELETON_CARD_PX, ROLE_SKELETON_ROW_PX } from './roles-table.ts';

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
  const failure = $derived(titledLoadFailureOf(rolesQuery, rolesMessages.loadError));
  const loading = $derived((rolesQuery.isLoading || catalogQuery.isLoading) && !failure);

  /** Cards in a narrow box, where the table does not fit. */
  const layout = createCompactContainer(ROLE_CARDS_BELOW_PX);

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

<!-- The cards have no header row: the button of the sort is in the header of the section. -->
{#snippet sectionHeader(title: string, hint: string, sortable: boolean)}
  <div class="flex items-start justify-between gap-3 p-5">
    <div class="min-w-0">
      <h2 class="wrap-anywhere">{title}</h2>
      <p class="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
    {#if layout.isCompact && sortable}
      <RolesSortButton {sort} onSortChange={next => (sort = next)} standalone />
    {/if}
  </div>
{/snippet}

{#snippet rows(list: readonly RoleEntity[])}
  <!-- The table fades in as one part: its rows have no motion of their own here. -->
  <div class={layout.isCompact ? 'flex flex-col gap-2 p-1.5' : 'relative overflow-x-auto p-1.5'} in:enter>
    {#if layout.isCompact}
      {#each list as role (role.key)}
        <RoleRow {role} {areas} {workspaceId} {canSeeHolders} asCard onOpen={open} />
      {/each}
    {:else}
      <Table class="table-fixed">
        <RolesTableHeader {sort} onSortChange={next => (sort = next)} />
        <TableBody>
          {#each list as role (role.key)}
            <RoleRow {role} {areas} {workspaceId} {canSeeHolders} onOpen={open} />
          {/each}
        </TableBody>
      </Table>
    {/if}
  </div>
{/snippet}

<!-- The rows of a section that loads, in the box of its table: the header, then the roles. The
     sections load as one: only the first is `announced`. It has the height of the empty state of a workspace with no own
     role. -->
{#snippet loadingRows(count: number, announced: boolean)}
  <div
    class={cn('flex flex-col p-1.5', layout.isCompact ? 'gap-2' : 'gap-0.5', announced && 'min-h-48')}
    data-part="roles-section-skeleton"
    {...announced
      ? { role: 'status', 'aria-busy': 'true', 'aria-label': t(rolesMessages.loading) }
      : { 'aria-hidden': 'true' }}
  >
    {#if !layout.isCompact}
      <Skeleton class="w-full rounded-[10px]" style="height: {ROLE_HEADER_ROW_PX}px" />
    {/if}
    {#each Array.from({ length: count }) as _, index (index)}
      <Skeleton
        class="w-full rounded-[10px]"
        style="height: {layout.isCompact ? ROLE_SKELETON_CARD_PX : ROLE_SKELETON_ROW_PX}px"
      />
    {/each}
  </div>
{/snippet}

{#if failure}
  <RolesLoadError error={rolesQuery.error} {failure} />
{:else}
  <!-- The frames and the titles of the sections read no data: they show while the roles load. -->
  <section class="overflow-hidden rounded-2xl border bg-card" {@attach layout.measure}>
    {@render sectionHeader(t(workspaceRolesTitle(workspaceName)), t(rolesMessages.ownRolesHint), loading || own.length > 0)}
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
    {@render sectionHeader(t(rolesMessages.fromInstance), t(rolesMessages.fromInstanceHint), true)}
    {#if loading}
      {@render loadingRows(5, false)}
    {:else}
      {@render rows(others)}
    {/if}
  </section>
{/if}
