<script lang="ts">
  import CheckIcon from '@lucide/svelte/icons/check';
  import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
  import { navigateTo } from '@scylla/core-sdk';
  import type { AccessSourceEntity } from '@base/features/access';
  import {
    ACTIONS,
    actionLabels,
    areaLabels,
    PERMISSION_CARDS_BELOW_PX,
    permissionLabel,
    type CatalogArea,
    type RoleLevel,
  } from '@base/features/roles';
  import { enter, ErrorState, exit, ListSkeleton, MORPH_BOX_CLASS, morphHeight } from '@scylla/ui';
  import { createCompactContainer } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { NO_VALUE } from '@shared/utils/date-utils.ts';
  import {
    Badge,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
  } from '@scylla/ui/primitives';
  import type { LoadFailure } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import {
    effectiveCell,
    membershipMessages,
    openRole,
  } from '../../../messages/membership.messages.ts';
  import { sourceRoleName } from '../../../presenters/member-role-name.ts';
  import ScopeLabel from '../ScopeLabel.svelte';

  interface Props {
    /** The catalog. `undefined` while it loads. */
    areas: readonly CatalogArea[] | undefined;
    /** The catalog did not load. */
    failure?: LoadFailure;
    level: RoleLevel;
    scopeId: string;
    scopeName: string;
    sources: ReadonlyMap<string, readonly AccessSourceEntity[]>;
    holder: 'people' | 'apps';
    slug: string;
  }

  let { areas: catalog, failure, level, scopeId, scopeName, sources, holder, slug }: Props = $props();

  const areas = $derived(catalog ?? []);
  /** As the table of the permissions of a role: with no room for the columns, a list. */
  const layout = createCompactContainer(PERMISSION_CARDS_BELOW_PX);
  const shown = $derived(
    areas.filter(
      area =>
        (holder === 'apps' || !area.machine) &&
        (level === 'project' ? area.level === 'project' : area.level !== 'platform'),
    ),
  );

  const cellOf = (area: CatalogArea, action: string) =>
    area.permissions.find(permission => permission.action === action);

  /** The permission of the cell that shows its sources. */
  let open = $state<string | null>(null);
  const openSources = $derived(open ? (sources.get(open) ?? []) : []);

  const isDirect = (id: string) => (sources.get(id) ?? []).some(one => one.scopeId === scopeId);

  const roleUrl = (source: AccessSourceEntity) =>
    `/${slug}/access/roles/${encodeURIComponent(source.roleKey)}`;

  const areaTitle = (area: CatalogArea) =>
    areaLabels[area.id] ? t(areaLabels[area.id].title) : area.id;
  const areaHint = (area: CatalogArea) => (areaLabels[area.id] ? t(areaLabels[area.id].hint) : '');
</script>

{#snippet mark(id: string)}
  {#if sources.has(id)}
    <button
      type="button"
      class="block rounded p-1 in-[td]:mx-auto hover:bg-muted {open === id
        ? 'ring-1 ring-primary'
        : ''}"
      aria-label={t(effectiveCell(permissionLabel(id, areas), scopeName))}
      onclick={() => (open = open === id ? null : id)}
    >
      <CheckIcon
        class="size-4 {isDirect(id) ? 'text-primary' : 'text-foreground'}"
      />
    </button>
  {:else}
    <span class="text-muted-foreground/60" data-hint={t(membershipMessages.doesNotHave)}>
      <span aria-hidden="true">·</span>
      <span class="sr-only">{t(membershipMessages.doesNotHave)}</span>
    </span>
  {/if}
{/snippet}

{#snippet areaName(area: CatalogArea)}
  <span class="block font-medium">{areaTitle(area)}</span>
  <span class="block text-xs text-muted-foreground">{areaHint(area)}</span>
{/snippet}

<div class={MORPH_BOX_CLASS} {@attach morphHeight}>
  {#if failure}
    <div out:exit><ErrorState size="compact" {...failure} /></div>
  {:else if !catalog}
    <!-- The header and the rows of the table. -->
    <div class="p-1.5" out:exit>
      <ListSkeleton rows={9} class="gap-0.5" rowClass="h-14 w-full rounded-[10px] first:h-12" />
    </div>
  {:else}
    <div in:enter out:exit>
      <div class="relative p-1.5" {@attach layout.measure}>
        {#if layout.isCompact}
          <ul class="flex flex-col divide-y text-sm">
            {#each shown as area (area.id)}
              <li class="flex flex-col gap-1 p-2.5" data-part="permission-card">
                <div>{@render areaName(area)}</div>
                <div class="flex flex-wrap gap-x-5">
                  {#each ACTIONS as action (action)}
                    {@const permission = cellOf(area, action)}
                    {#if permission}
                      <span class="flex min-h-9 items-center gap-1 text-xs">
                        {@render mark(permission.id)}
                        {t(actionLabels[action])}
                      </span>
                    {/if}
                  {/each}
                </div>
              </li>
            {/each}
          </ul>
        {:else}
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead class="min-w-40">{t(membershipMessages.resource)}</TableHead>
              {#each ACTIONS as action (action)}
                <TableHead class="w-[72px] px-1 text-center">{t(actionLabels[action])}</TableHead>
              {/each}
            </TableRow>
          </TableHeader>
          <TableBody>
            {#each shown as area (area.id)}
              <TableRow>
                <TableCell class="whitespace-normal">
                  {@render areaName(area)}
                </TableCell>
                {#each ACTIONS as action (action)}
                  {@const permission = cellOf(area, action)}
                  <TableCell class="px-2 text-center">
                    {#if permission}
                      {@render mark(permission.id)}
                    {:else}
                      <span class="text-muted-foreground/60" aria-hidden="true">{NO_VALUE}</span>
                    {/if}
                  </TableCell>
                {/each}
              </TableRow>
            {/each}
          </TableBody>
        </Table>
        {/if}
      </div>

      {#if open}
        <div class="border-t p-4 text-sm" role="status">
          <div class="flex items-center justify-between gap-3">
            <p class="font-medium">{t(effectiveCell(permissionLabel(open, areas), scopeName))}</p>
            <Badge variant="secondary">{t(membershipMessages.yes)}</Badge>
          </div>
          <p class="mt-2 text-xs text-muted-foreground">{t(membershipMessages.from)}</p>
          <ul class="mt-1 flex flex-col gap-2">
            {#each openSources as source (`${source.scopeId}-${source.roleKey}`)}
              <li class="flex items-center justify-between gap-3">
                <span class="flex min-w-0 items-center gap-2">
                  <ScopeLabel kind={source.scopeKind} id={source.scopeId} name={source.scopeName} />
                  <ChevronRightIcon class="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span class="font-medium">{sourceRoleName(source)}</span>
                </span>
                <button
                  type="button"
                  class="text-xs font-medium text-primary hover:underline"
                  onclick={() => navigateTo(roleUrl(source))}
                >
                  {t(openRole(sourceRoleName(source)))}
                </button>
              </li>
            {/each}
          </ul>
        </div>
      {/if}

      <div class="flex flex-wrap gap-5 border-t bg-muted/60 px-4 py-2.5 text-xs text-muted-foreground">
        <span class="flex items-center gap-1.5">
          <CheckIcon class="size-3.5 text-primary" />
          {t(membershipMessages.legendHere)}
        </span>
        <span class="flex items-center gap-1.5">
          <CheckIcon class="size-3.5 text-foreground" />
          {t(membershipMessages.legendAbove)}
        </span>
        <span class="flex items-center gap-1.5">· {t(membershipMessages.doesNotHave)}</span>
        <span class="flex items-center gap-1.5">— {t(membershipMessages.noSuchAction)}</span>
      </div>
    </div>
  {/if}
</div>
