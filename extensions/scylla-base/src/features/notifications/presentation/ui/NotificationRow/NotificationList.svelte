<script lang="ts">
  import InboxIcon from '@lucide/svelte/icons/inbox';
  import SearchXIcon from '@lucide/svelte/icons/search-x';
  import XIcon from '@lucide/svelte/icons/x';
  import { createQuery } from '@scylla/core-sdk';
  import { workspaceQueries } from '@base/features/workspace';
  import { EmptyState, enter, ErrorState, exit } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Skeleton } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import type { NotificationEntity } from '../../../domain/entities/notification.entity.ts';
  import { notificationMessages as messages } from '../../messages/notifications.messages.ts';
  import { compactSectionsOf, sectionsOf } from '../../presenters/sections.ts';
  import NotificationRow from './NotificationRow.svelte';

  interface Props {
    rows: readonly NotificationEntity[];
    isLoading: boolean;
    /** The skeleton has the layout of a row: give the rows that the list will show. */
    skeletonRows?: number;
    isError: boolean;
    onRetry: () => void;
    /** The new try of a failed read runs: "Try again" is busy. */
    retrying?: boolean;
    /** `true` if a filter can hide rows. */
    filtered?: boolean;
    /** The view of the notifications marked as done: its empty state names this view. */
    done?: boolean;
    onClearFilter?: () => void;
    slug: string | null;
    onNavigate?: () => void;
    /** In the panel: no time labels, and the short form of a row. */
    compact?: boolean;
    /** On the full page: the selection of the rows. */
    isSelected?: (id: string) => boolean;
    onToggleSelect?: (id: string) => void;
    /** On the full page: the row that the keys act on. */
    activeId?: string | null;
  }

  let {
    rows,
    isLoading,
    skeletonRows = 4,
    isError,
    onRetry,
    retrying = false,
    filtered = false,
    done = false,
    onClearFilter,
    slug,
    onNavigate,
    compact = false,
    isSelected,
    onToggleSelect,
    activeId = null,
  }: Props = $props();

  const sections = $derived(compact ? compactSectionsOf(rows) : sectionsOf(rows));
  // The list of the switcher: its icons fill the rows that come with no icon of the workspace.
  const mine = createQuery(() => workspaceQueries.mine());
</script>

<!-- One grid cell: the leaving skeleton and the arriving list cross-fade in place. -->
<div class="grid grid-cols-1 *:col-start-1 *:row-start-1">
  {#if isLoading}
    <div class="flex flex-col" role="status" out:exit>
      {#each { length: skeletonRows }, index (index)}
        <div data-testid="notification-skeleton" class="flex items-center gap-2">
          {#if onToggleSelect}
            <Skeleton class="size-4 shrink-0" />
          {/if}
          <div class="flex min-w-0 flex-1 items-center gap-2 p-2">
            <span class="size-2 shrink-0"></span>
            <Skeleton class="size-6 shrink-0 rounded-full" />
            <Skeleton class="h-4 flex-1" />
            <Skeleton class="h-3 w-10 shrink-0" />
          </div>
        </div>
      {/each}
    </div>
  {:else if isError}
    <ErrorState size="compact" message={t(messages.loadFailed)} {onRetry} {retrying} />
  {:else if rows.length === 0 && filtered}
    <EmptyState
      size="compact"
      icon={SearchXIcon}
      title={t(messages.emptyFilter)}
      action={onClearFilter
        ? { label: t(messages.clearFilter), icon: XIcon, onSelect: onClearFilter }
        : undefined}
    />
  {:else if rows.length === 0}
    <EmptyState
      size="compact"
      icon={InboxIcon}
      title={t(done ? messages.emptyDone : messages.empty)}
      description={t(done ? messages.emptyDoneHint : messages.emptyHint)}
    />
  {:else}
    <div class="flex flex-col gap-2" in:enter>
      {#each sections as section, index (section.id)}
        <section>
          {#if section.title}
            <h3
              class={cn(
                'py-1 text-xs text-muted-foreground uppercase',
                onToggleSelect ? 'pr-2 pl-6' : 'px-2',
              )}
            >
              {t(section.title)}
            </h3>
          {:else if index > 0}
            <hr class="mx-2 mb-1" />
          {/if}
          <ul class="flex flex-col">
            {#each section.rows as row (row.id)}
              <NotificationRow
                {row}
                {slug}
                {onNavigate}
                {compact}
                selected={isSelected?.(row.id) ?? false}
                onToggleSelect={onToggleSelect ? () => onToggleSelect(row.id) : undefined}
                active={activeId === row.id}
                workspaces={mine.data ?? []}
              />
            {/each}
          </ul>
        </section>
      {/each}
    </div>
  {/if}
</div>
