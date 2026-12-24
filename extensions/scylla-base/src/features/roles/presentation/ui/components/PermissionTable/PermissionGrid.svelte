<script lang="ts">
  import CheckIcon from '@lucide/svelte/icons/check';
  import { t } from '@scylla/ui/i18n';
  import {
    Checkbox,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
    Tooltip,
    TooltipContent,
    TooltipTrigger,
  } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import type { RoleLevel } from '../../../../domain/entities/role.entity.ts';
  import {
    togglePermission,
    type CatalogArea,
  } from '../../../../domain/structs/catalog.struct.ts';
  import {
    allOf,
    areaLabels,
    clearTab,
    rolesMessages,
    selectTab,
  } from '../../../messages/roles.messages.ts';
  import {
    cellTitle,
    flipAll,
    markOf,
    openInColumn,
    openInTab,
    permissionLabel,
    tableActions,
    type PermissionRow,
  } from '../../../presenters/permission-table.presenter.ts';
  import ActionHead from './ActionHead.svelte';
  import { ALWAYS_ON_CLASS } from './permission-table.ts';

  interface Props {
    rows: readonly PermissionRow[];
    /** The whole catalog: a dependency can be in another area. */
    areas: readonly CatalogArea[];
    /** The level of the role: a role of the platform needs more for a permission of a workspace. */
    level: RoleLevel;
    selected: ReadonlySet<string>;
    /** Absent: the table only shows. */
    onChange?: (selected: Set<string>) => void;
  }

  let { rows, areas, level, selected, onChange }: Props = $props();

  let hovered = $state<string | null>(null);

  const actions = $derived(tableActions(rows.map(row => row.area)));

  const tabIds = $derived(openInTab(rows));
  const tabMark = $derived(markOf(tabIds, selected));
  const tabTip = $derived(
    t(tabMark === 'all' ? clearTab(tabIds.length) : selectTab(tabIds.length)),
  );

  const flip = (ids: readonly string[]) => onChange?.(flipAll(ids, selected, areas, level));

  const areaTitle = (area: CatalogArea) =>
    areaLabels[area.id] ? t(areaLabels[area.id].title) : area.id;
  const areaHint = (area: CatalogArea) => (areaLabels[area.id] ? t(areaLabels[area.id].hint) : '');
</script>

{#snippet markBox(ids: readonly string[], label: string, props: Record<string, unknown> = {})}
  {@const mark = markOf(ids, selected)}
  <Checkbox
    {...props}
    checked={mark === 'all'}
    indeterminate={mark === 'some'}
    aria-label={label}
    onCheckedChange={() => flip(ids)}
  />
{/snippet}

<Table class="min-w-[640px]">
  <TableHeader>
    <TableRow>
      <TableHead class="max-sm:sticky max-sm:left-0 max-sm:z-10 max-sm:w-36 max-sm:min-w-36 max-sm:px-2">
        <span class="flex items-center">
          {#if onChange}
            <span class="flex w-7 shrink-0 items-center">
              {#if tabIds.length > 0}
                <Tooltip>
                  <TooltipTrigger>
                    {#snippet child({ props })}
                      {@render markBox(tabIds, t(rolesMessages.allOnTab), props)}
                    {/snippet}
                  </TooltipTrigger>
                  <TooltipContent>{tabTip}</TooltipContent>
                </Tooltip>
              {/if}
            </span>
          {/if}
          {t(rolesMessages.resource)}
        </span>
      </TableHead>
      {#each actions as action (action)}
        {@const ids = onChange ? openInColumn(rows, action) : []}
        <ActionHead
          {action}
          mark={ids.length > 0 ? markOf(ids, selected) : undefined}
          onFlip={() => flip(ids)}
          onHover={on => (hovered = on ? action : null)}
        />
      {/each}
    </TableRow>
  </TableHeader>
  <TableBody>
    {#each rows as row (row.area.id)}
      <TableRow>
        <TableCell
          class="whitespace-normal max-sm:sticky max-sm:left-0 max-sm:z-10 max-sm:w-36 max-sm:min-w-36 max-sm:bg-card max-sm:px-2"
        >
          <span class="flex items-center">
            {#if onChange}
              <span class="flex w-7 shrink-0 items-center">
                {#if row.open.length > 0}
                  {@render markBox(row.open, t(allOf(areaTitle(row.area))))}
                {/if}
              </span>
            {/if}
            <span>
              <span class="block font-medium">{areaTitle(row.area)}</span>
              <span class="block text-xs text-muted-foreground">{areaHint(row.area)}</span>
            </span>
          </span>
        </TableCell>
        {#each row.cells as cell (cell.action)}
          {@const name = cell.kind === 'none' ? '' : permissionLabel(cell.id, areas)}
          <TableCell
            class={cn(
              'px-2 text-center [&:has([role=checkbox])]:pr-2',
              hovered === cell.action && 'bg-primary/6',
            )}
          >
            {#if cell.kind === 'none'}
              <span class="mx-auto block h-[1.5px] w-2 bg-input" aria-hidden="true"></span>
            {:else if onChange}
              <Checkbox
                checked={cell.checked}
                disabled={cell.kind !== 'open'}
                class={cell.kind === 'always' ? ALWAYS_ON_CLASS : undefined}
                data-hint={cellTitle(cell, areas)}
                aria-label={name}
                onCheckedChange={() => onChange?.(togglePermission(selected, cell.id, areas, level))}
              />
            {:else if cell.checked}
              <CheckIcon class="mx-auto size-4 text-primary" aria-label={name} />
            {:else}
              <span class="text-muted-foreground/60" data-hint={t(rolesMessages.legendOff)}>
                <span aria-hidden="true">·</span>
                <span class="sr-only">{t(rolesMessages.legendOff)}</span>
              </span>
            {/if}
          </TableCell>
        {/each}
      </TableRow>
    {/each}
  </TableBody>
</Table>
