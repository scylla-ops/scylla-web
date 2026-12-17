<script lang="ts">
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import XIcon from '@lucide/svelte/icons/x';
  import { createQuery, isRetrying, navigateTo, routePathname } from '@scylla/core-sdk';
  import { EmptyState, ListSkeleton, SegmentedControl } from '@scylla/ui';
  import RolesLoadError from './RolesLoadError.svelte';
  import { t } from '@scylla/ui/i18n';
  import {
    Input,
    Table,
    TableBody,
    TableCell,
    TableFrame,
    TableRow,
  } from '@scylla/ui/primitives';
  import {
    filterLabels,
    groupHints,
    groupLabels,
    rolesMessages,
  } from '../../messages/roles.messages.ts';
  import {
    groupRoles,
    ROLE_FILTERS,
    sortRoles,
    type RoleFilter,
    type RoleSort,
  } from '../../presenters/roles-list.presenter.ts';
  import { roleName } from '../../role-labels.ts';
  import { canSeeRoleHolders, roleQueries } from '../../roles.queries.ts';
  import RoleRow from './RoleRow.svelte';
  import RolesTableHeader from './RolesTableHeader.svelte';
  import { ROLE_SKELETON_ROW_PX } from './roles-table.ts';

  const rolesQuery = createQuery(() => ({
    ...roleQueries.list(),
    meta: { showsOwnError: true },
    retry: false,
  }));
  const catalogQuery = createQuery(() => roleQueries.catalog());
  const rolesRetrying = $derived(isRetrying(rolesQuery));
  const catalogRetrying = $derived(isRetrying(catalogQuery));
  const loading = $derived(
    (rolesQuery.isLoading || catalogQuery.isLoading) && !rolesRetrying && !catalogRetrying,
  );
  /** One error state for the two reads: the roles and the catalog of the permissions. */
  const loadFailed = $derived(
    rolesQuery.isError || catalogQuery.isError || rolesRetrying || catalogRetrying,
  );
  /** "Try again" reads again each query that failed, so one click is enough. */
  const retryFailed = () => {
    if (rolesQuery.isError) void rolesQuery.refetch();
    if (catalogQuery.isError) void catalogQuery.refetch();
  };

  let filter = $state<RoleFilter>('all');
  let search = $state('');
  let sort = $state<RoleSort>('none');

  const areas = $derived(catalogQuery.data ?? []);
  const canSeeHolders = $derived(canSeeRoleHolders());
  const groups = $derived(
    groupRoles(rolesQuery.data ?? [], filter, search).map(group => ({
      ...group,
      roles: sortRoles(group.roles, sort, roleName),
    })),
  );
  const filterOptions = $derived(
    ROLE_FILTERS.map(value => ({ value, label: t(filterLabels[value]) })),
  );

  const open = (key: string) => navigateTo(`${routePathname()}/${encodeURIComponent(key)}`);

  const SEARCH_ID = 'roles-search';
  const clearFilters = () => {
    filter = 'all';
    search = '';
    document.getElementById(SEARCH_ID)?.focus();
  };
</script>

{#if loadFailed && !loading}
  <RolesLoadError
    error={rolesQuery.error ?? catalogQuery.error}
    onRetry={retryFailed}
    retrying={rolesRetrying || catalogRetrying}
  />
{:else}
  <!-- The toolbar reads no data: it shows while the roles load. -->
  <div class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
    <SegmentedControl
      value={filter}
      options={filterOptions}
      onChange={next => (filter = next)}
      aria-label={t(rolesMessages.filterLabel)}
    />
    <Input
      id={SEARCH_ID}
      class="md:w-64"
      placeholder={t(rolesMessages.search)}
      aria-label={t(rolesMessages.search)}
      value={search}
      oninput={event => (search = event.currentTarget.value)}
    />
  </div>

  {#if loading}
    <ListSkeleton variant="table" rows={5} rowHeight={ROLE_SKELETON_ROW_PX} />
  {:else}
    <!-- A search with no match keeps the frame and the header: the state is in the body. -->
    <TableFrame class="@container">
      <Table class="min-w-[640px] table-fixed">
        <RolesTableHeader {sort} onSortChange={next => (sort = next)} />
        {#each groups as group (group.id)}
          <TableBody>
            <TableRow>
              <TableCell class="text-xs whitespace-normal" colspan={4}>
                <span class="font-semibold text-foreground">{t(groupLabels[group.id])}</span>
                <span class="ml-2 text-muted-foreground">{t(groupHints[group.id])}</span>
              </TableCell>
            </TableRow>
            {#each group.roles as role (role.key)}
              <RoleRow {role} {areas} {canSeeHolders} onOpen={open} />
            {/each}
          </TableBody>
        {:else}
          <TableBody>
            <!-- A plain row: only the state fades in. The state has the width of the frame (a
              container), and stays in view when the narrow frame scrolls the table. -->
            <tr>
              <TableCell class="p-0 whitespace-normal" colspan={4}>
                <div class="sticky left-0 w-[100cqw]">
                  <EmptyState
                    size="compact"
                    icon={SearchXIcon}
                    title={t(rolesMessages.noRoleMatches)}
                    description={t(rolesMessages.noRoleMatchesHint)}
                    action={{
                      label: t(rolesMessages.clearFilters),
                      icon: XIcon,
                      onSelect: clearFilters,
                    }}
                  />
                </div>
              </TableCell>
            </tr>
          </TableBody>
        {/each}
      </Table>
    </TableFrame>
  {/if}
{/if}
