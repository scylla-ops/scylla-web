import type { Snippet } from 'svelte';
import { renderSnippet } from '@tanstack/svelte-table';
import type { DataTableColumn } from '@scylla/ui';
import { t } from '@scylla/ui/i18n';
import type { PipelineMetadata } from '@base/features/pipeline/domain/entities/pipeline.entity.ts';
import { pipelineMessages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';

/** The height of a row of the table, in px: the skeleton of the page draws its rows with it. */
export const PIPELINE_SKELETON_ROW_PX = 80;

/** The height of a card of the list, in px, for the skeleton of the page. */
export const PIPELINE_SKELETON_CARD_PX = 162;

export interface PipelineCells {
  status: Snippet<[PipelineMetadata]>;
  history: Snippet<[PipelineMetadata]>;
  actions: Snippet<[PipelineMetadata]>;
}

/** Rows of 80 px: the 64 px status icon and `py-2`. */
export const pipelineColumns = (cells: PipelineCells): DataTableColumn<PipelineMetadata>[] => [
  {
    id: 'status',
    header: t(pipelineMessages.status),
    cell: ({ row }) => renderSnippet(cells.status, row.original),
    // The icon (64), the gap (12) and the text (208), in pl-2 pr-3.
    size: 304,
    minSize: 304,
    meta: { card: 'title', align: 'left', class: 'py-2 pr-3 pl-2' },
  },
  {
    id: 'history',
    header: t(pipelineMessages.history),
    cell: ({ row }) => renderSnippet(cells.history, row.original),
    // No size: takes the space left, down to 180px.
    minSize: 180,
    meta: { card: 'body', align: 'left', class: 'px-3 py-2' },
  },
  {
    id: 'actions',
    header: t(pipelineMessages.actions),
    cell: ({ row }) => renderSnippet(cells.actions, row.original),
    // `RowActions`: Run (32), the gap (4) and the menu (32), in px-4.
    size: 100,
    minSize: 100,
    meta: { align: 'right', card: 'actions', srOnlyHeader: true },
  },
];
