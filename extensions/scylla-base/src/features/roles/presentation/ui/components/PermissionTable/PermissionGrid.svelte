<script lang="ts">
  import CheckIcon from '@lucide/svelte/icons/check';
  import { createCompactContainer } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import {
    Checkbox,
    Label,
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
    actionLabel,
    tableActions,
    type PermissionCell,
    type PermissionRow,
  } from '../../../presenters/permission-table.presenter.ts';
  import ActionHead from './ActionHead.svelte';
  import { ALWAYS_ON_CLASS, PERMISSION_CARDS_BELOW_PX } from './permission-table.ts';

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
  /** With no room for its columns, the table is a list: the actions of an area under its name. */
  const layout = createCompactContainer(PERMISSION_CARDS_BELOW_PX);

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

{#snippet cellMark(cell: Exclude<PermissionCell, { kind: 'none' }>)}
  {@const name = permissionLabel(cell.id, areas)}
  {#if onChange}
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
{/snippet}

{#snippet areaName(area: CatalogArea)}
  <span>
    <span class="block font-medium">{areaTitle(area)}</span>
    <span class="block text-xs text-muted-foreground">{areaHint(area)}</span>
  </span>
{/snippet}

<div {@attach layout.measure}>
{#if layout.isCompact}
  <ul class="flex flex-col divide-y text-sm">
    {#if onChange && tabIds.length > 0}
      <li class="p-2.5">
        <Label class="flex items-center gap-3 text-xs text-muted-foreground">
          {@render markBox(tabIds, t(rolesMessages.allOnTab))}
          {t(rolesMessages.allOnTab)}
        </Label>
      </li>
    {/if}
    {#each rows as row (row.area.id)}
      <li class="flex flex-col gap-1 p-2.5" data-part="permission-card">
        <div class="flex items-center gap-3">
          {#if onChange && row.open.length > 0}
            {@render markBox(row.open, t(allOf(areaTitle(row.area))))}
          {/if}
          {@render areaName(row.area)}
        </div>
        <div class={cn('flex flex-wrap gap-x-5', onChange && 'pl-7')}>
          {#each row.cells as cell (cell.action)}
            {#if cell.kind !== 'none'}
              <Label class="flex min-h-9 items-center gap-2 text-xs font-normal">
                {@render cellMark(cell)}
                {actionLabel(cell.action)}
              </Label>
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
      <TableHead class="min-w-40">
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
        <TableCell class="whitespace-normal">
          <span class="flex items-center">
            {#if onChange}
              <span class="flex w-7 shrink-0 items-center">
                {#if row.open.length > 0}
                  {@render markBox(row.open, t(allOf(areaTitle(row.area))))}
                {/if}
              </span>
            {/if}
            {@render areaName(row.area)}
          </span>
        </TableCell>
        {#each row.cells as cell (cell.action)}
          <TableCell
            class={cn(
              'px-2 text-center [&:has([role=checkbox])]:pr-2',
              hovered === cell.action && 'bg-primary/6',
            )}
          >
            {#if cell.kind === 'none'}
              <span class="mx-auto block h-[1.5px] w-2 bg-input" aria-hidden="true"></span>
            {:else}
              {@render cellMark(cell)}
            {/if}
          </TableCell>
        {/each}
      </TableRow>
    {/each}
  </TableBody>
</Table>
{/if}
</div>
