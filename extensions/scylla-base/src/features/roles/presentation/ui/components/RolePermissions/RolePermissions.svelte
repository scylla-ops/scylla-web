<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import type { RoleEntity } from '@base/features/roles/domain/entities/role.entity.ts';
  import type { CatalogArea } from '@base/features/roles/domain/structs/catalog.struct.ts';
  import {
    morePermissions,
    rolesMessages,
  } from '@base/features/roles/presentation/messages/roles.messages.ts';
  import {
    permissionSummary,
    type PermissionChip,
  } from '@base/features/roles/presentation/presenters/role-permissions.presenter.ts';
  import { markCut } from './cut-list.attachments.ts';
  import { fitChips } from './fit-chips.attachments.ts';

  let { role, areas }: { role: RoleEntity; areas: readonly CatalogArea[] } = $props();

  const GAP = 6;
  const PILL =
    'inline-flex shrink-0 items-center rounded-md px-[7px] py-[3px] text-xs font-medium whitespace-nowrap';

  const summary = $derived(permissionSummary(role, areas));
  let fitting = $state<number>();
  let open = $state(false);
</script>

{#snippet chip(item: PermissionChip)}
  <span
    class="inline-flex shrink-0 items-center gap-[5px] rounded-md border px-2 py-[3px] text-xs whitespace-nowrap"
  >
    <span class="font-medium text-foreground">{item.title}</span>
    <span class="text-muted-foreground">{item.actions.join(' · ')}</span>
  </span>
{/snippet}

<!-- The card is at most as high as its room in the window. The list gives the height that misses:
  the title and the last line always show. -->
{#snippet moreCard(hidden: PermissionChip[])}
  <p class="shrink-0 px-1.5 text-xs font-medium text-muted-foreground">
    {t(morePermissions(hidden.length))}
  </p>
  <ul
    class="flex min-h-0 flex-col overflow-hidden rounded-md bg-muted py-1 data-cut:[mask-image:linear-gradient(to_bottom,black_calc(100%-1.5rem),transparent)]"
    {@attach markCut}
  >
    {#each hidden as item (item.area)}
      <li
        class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-[5px] pr-1.5 pl-2.5"
      >
        <span class="min-w-0 text-xs font-medium wrap-anywhere text-foreground">{item.title}</span>
        <span class="flex flex-wrap gap-1">
          {#each item.actions as action (action)}
            <span
              class="rounded-[4px] border bg-card px-1.5 py-px text-xs whitespace-nowrap text-muted-foreground"
            >
              {action}
            </span>
          {/each}
        </span>
      </li>
    {/each}
  </ul>
  <p class="shrink-0 px-1.5 pb-0.5 text-xs text-muted-foreground">
    {role.builtin ? t(rolesMessages.openToSee) : t(rolesMessages.openToChange)}
  </p>
{/snippet}

<div>
  {#if summary.kind === 'full'}
    <span
      class="inline-flex max-w-full items-center gap-[5px] rounded-md bg-primary/12 px-2 py-[3px] text-xs whitespace-nowrap"
    >
      <span class="shrink-0 font-medium text-primary">{t(rolesMessages.fullControl)}</span>
      <span class="truncate text-muted-foreground" title={summary.hint}>{summary.hint}</span>
    </span>
  {:else if summary.kind === 'viewOnly'}
    <span
      class="inline-flex max-w-full items-center gap-[5px] rounded-md border px-2 py-[3px] text-xs whitespace-nowrap"
    >
      <span class="shrink-0 font-medium text-foreground">{t(rolesMessages.viewOnly)}</span>
      <span class="truncate text-muted-foreground" title={summary.areas}>{summary.areas}</span>
    </span>
  {:else if summary.kind === 'chips'}
    {@const shown = summary.chips.slice(0, fitting ?? summary.chips.length)}
    {@const hidden = summary.chips.slice(shown.length)}
    <!-- The two boxes clip: each one gives the focus ring of "+N" 4 px, and no chip moves. -->
    <div
      class="relative -m-1 overflow-hidden p-1"
      {@attach fitChips(GAP, count => (fitting = count))}
    >
      <div
        data-measure
        aria-hidden="true"
        class="invisible absolute top-1 left-1 flex w-max gap-1.5"
      >
        {#each summary.chips as item (item.area)}
          {@render chip(item)}
        {/each}
        <span class={PILL}>+{summary.chips.length}</span>
      </div>
      <!-- 32 px: the height of a chip and the room, also when "+N" is alone. -->
      <div class="-m-1 flex min-h-8 items-center gap-1.5 overflow-hidden p-1">
        {#each shown as item (item.area)}
          {@render chip(item)}
        {/each}
        {#if hidden.length > 0}
          <Tooltip onOpenChange={next => (open = next)}>
            <TooltipTrigger>
              {#snippet child({ props })}
                <button
                  {...props}
                  type="button"
                  class={cn(
                    PILL,
                    'outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    open ? 'bg-foreground text-card' : 'bg-muted text-muted-foreground',
                  )}
                >
                  +{hidden.length}
                </button>
              {/snippet}
            </TooltipTrigger>
            <TooltipContent
              side="top"
              sideOffset={6}
              collisionPadding={8}
              arrow={false}
              class="flex max-h-(--bits-tooltip-content-available-height) w-max max-w-[min(320px,var(--bits-tooltip-content-available-width))] min-w-[232px] flex-col gap-1.5 rounded-[10px] border bg-card px-1.5 pt-2.5 pb-1.5 text-card-foreground shadow-[0_1px_3px_0_rgba(0,0,0,0.06),0_4px_12px_-2px_rgba(0,0,0,0.08)]"
            >
              {@render moreCard(hidden)}
            </TooltipContent>
          </Tooltip>
        {/if}
      </div>
    </div>
  {:else}
    <span class="text-muted-foreground">—</span>
  {/if}
</div>
