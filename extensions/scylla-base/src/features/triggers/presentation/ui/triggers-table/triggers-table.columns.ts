import type { Snippet } from 'svelte';
import { renderSnippet } from '@tanstack/svelte-table';
import type { DataTableColumn } from '@scylla/ui';
import { t } from '@scylla/ui/i18n';
import type { TriggerEntity } from '@base/features/triggers/domain/entities/trigger.entity.ts';
import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';

/** The height of a row of the table, in px: the skeleton of the page draws its rows with it. */
export const TRIGGER_SKELETON_ROW_PX = 72;

export interface TriggerCells {
  name: Snippet<[TriggerEntity]>;
  source: Snippet<[TriggerEntity]>;
  status: Snippet<[TriggerEntity]>;
  enabled: Snippet<[TriggerEntity]>;
  actions: Snippet<[TriggerEntity]>;
}

export const triggerColumns = (cells: TriggerCells): DataTableColumn<TriggerEntity>[] => [
  {
    id: 'name',
    header: t(triggersMessages.name),
    cell: ({ row }) => renderSnippet(cells.name, row.original),
    // Sized, so it does not absorb the free width: the source is what is worth reading.
    size: 220,
    minSize: 220,
    meta: { card: 'title', align: 'left' },
  },
  {
    id: 'source',
    header: t(triggersMessages.source),
    cell: ({ row }) => renderSnippet(cells.source, row.original),
    size: 380,
    minSize: 200,
    meta: { card: 'body' },
  },
  {
    id: 'status',
    header: t(triggersMessages.status),
    cell: ({ row }) => renderSnippet(cells.status, row.original),
    size: 140,
    minSize: 120,
    meta: { card: 'meta' },
  },
  {
    id: 'enabled',
    header: t(triggersMessages.enabledColumn),
    cell: ({ row }) => renderSnippet(cells.enabled, row.original),
    size: 70,
    minSize: 60,
    meta: { card: 'actions' },
  },
  {
    id: 'actions',
    header: t(triggersMessages.actions),
    cell: ({ row }) => renderSnippet(cells.actions, row.original),
    // Keeps the compact menu reachable.
    size: 100,
    minSize: 80,
    meta: { card: 'actions' },
  },
];
