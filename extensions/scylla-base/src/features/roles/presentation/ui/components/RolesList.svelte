<script lang="ts">
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import XIcon from '@lucide/svelte/icons/x';
  import { createQuery, navigateTo, routePathname } from '@scylla/core-sdk';
  import {
    AddRow,
    EmptyState,
    enter,
    SearchField,
    SegmentedControl,
  } from '@scylla/ui';
  import { createCompactContainer } from '@scylla/ui/state';
  import RolesLoadError from './RolesLoadError.svelte';
  import { t } from '@scylla/ui/i18n';
  import { oneFailureOf, titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import {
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
  import { ROLE_CARDS_BELOW_PX } from './roles-table.ts';
  import RoleRow from './RoleRow.svelte';
  import RolesSortButton from './RolesSortButton.svelte';
  import RolesTableHeader from './RolesTableHeader.svelte';
  import RolesTableSkeleton from './RolesTableSkeleton.svelte';

  interface Props {
    /** Opens what the "New role" button of the page opens. Unset without the permission. */
    onNew?: () => void;
  }

  let { onNew }: Props = $props();

  const rolesQuery = createQuery(() => ({
    ...roleQueries.list(),
    meta: { showsOwnError: true },
    retry: false,
  }));
  const catalogQuery = createQuery(() => roleQueries.catalog());
  /** One error state for the two reads: the roles and the catalog of the permissions. */
  const failure = $derived(
    oneFailureOf(
      [rolesQuery, catalogQuery].map(query => titledLoadFailureOf(query, rolesMessages.loadError)),
    ),
  );
  const loading = $derived((rolesQuery.isLoading || catalogQuery.isLoading) && !failure);

  /** Cards in a narrow box, where the table does not fit. */
  const layout = createCompactContainer(ROLE_CARDS_BELOW_PX);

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

{#snippet noMatch()}
  <EmptyState
    size="compact"
    icon={SearchXIcon}
    title={t(rolesMessages.noRoleMatches)}
    description={t(rolesMessages.noRoleMatchesHint)}
    action={{ label: t(rolesMessages.clearFilters), icon: XIcon, onSelect: clearFilters }}
  />
{/snippet}

{#if failure}
  <RolesLoadError error={rolesQuery.error ?? catalogQuery.error} {failure} />
{:else}
  <!-- The toolbar reads no data: it shows while the roles load. -->
  <div
    class="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center"
    {@attach layout.measure}
  >
    <SearchField
      id={SEARCH_ID}
      bind:value={search}
      placeholder={t(rolesMessages.search)}
      label={t(rolesMessages.search)}
      shortcut
    />
    <SegmentedControl
      value={filter}
      options={filterOptions}
      onChange={next => (filter = next)}
      aria-label={t(rolesMessages.filterLabel)}
    />
    {#if layout.isCompact}
      <div class="flex">
        <RolesSortButton {sort} onSortChange={next => (sort = next)} standalone />
      </div>
    {/if}
  </div>

  {#if loading}
    <RolesTableSkeleton asCards={layout.isCompact} />
  {:else}
    <!-- A search with no match keeps the frame and the header: the state is in the body. -->
    <div in:enter>
      {#if layout.isCompact}
        <div class="flex flex-col gap-6">
          {#each groups as group (group.id)}
            <section class="flex flex-col gap-3">
              <p class="text-xs">
                <span class="font-semibold text-foreground">{t(groupLabels[group.id])}</span>
                <span class="ml-2 text-muted-foreground">{t(groupHints[group.id])}</span>
              </p>
              {#each group.roles as role (role.key)}
                <RoleRow {role} {areas} {canSeeHolders} asCard onOpen={open} />
              {/each}
            </section>
          {:else}
            {@render noMatch()}
          {/each}
        </div>
      {:else}
        <TableFrame class="@container">
          <Table class="table-fixed">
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
                      {@render noMatch()}
                    </div>
                  </TableCell>
                </tr>
              </TableBody>
            {/each}
          </Table>
        </TableFrame>
      {/if}
      <AddRow
        label={t(rolesMessages.newRole)}
        shown={!!onNew && filter === 'all' && search.trim() === ''}
        onclick={onNew}
      />
    </div>
  {/if}
{/if}
