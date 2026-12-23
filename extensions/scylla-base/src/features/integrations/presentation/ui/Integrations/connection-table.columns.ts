import type { Snippet } from 'svelte';
import { renderSnippet } from '@tanstack/svelte-table';
import type { DataTableColumn } from '@scylla/ui';
import { t } from '@scylla/ui/i18n';
import type { VcsConnectionEntity } from '@base/features/integrations/domain/entities/vcs-connection.entity.ts';
import { integrationsMessages as messages } from '@base/features/integrations/presentation/messages/integrations.messages.ts';

/** The height of a card with no problem, in px, for the skeleton of the page. */
export const CONNECTION_SKELETON_CARD_PX = 136;

export interface ConnectionCells {
  account: Snippet<[VcsConnectionEntity]>;
  repositories: Snippet<[VcsConnectionEntity]>;
  state: Snippet<[VcsConnectionEntity]>;
  actions: Snippet<[VcsConnectionEntity]>;
}

/** The columns with no size share the free width in equal parts. */
export const connectionColumns = (
  cells: ConnectionCells,
): DataTableColumn<VcsConnectionEntity>[] => [
  {
    id: 'account',
    header: t(messages.account),
    cell: ({ row }) => renderSnippet(cells.account, row.original),
    minSize: 200,
    meta: { align: 'left', card: 'title' },
  },
  {
    id: 'repositories',
    header: t(messages.repositories),
    cell: ({ row }) => renderSnippet(cells.repositories, row.original),
    // Two lines: the repositories, then the events, « Toutes les 15 min » (114) with its icon.
    size: 148,
    minSize: 148,
    meta: { align: 'left', card: 'meta' },
  },
  {
    id: 'state',
    header: t(messages.state),
    cell: ({ row }) => renderSnippet(cells.state, row.original),
    // « Configurer sur GitHub » is 178 px, in px-4.
    minSize: 210,
    meta: { align: 'left', card: 'body' },
  },
  {
    id: 'actions',
    header: t(messages.actionsHeader),
    cell: ({ row }) => renderSnippet(cells.actions, row.original),
    // The menu of `RowActions` (32), in px-4.
    size: 64,
    minSize: 64,
    meta: { align: 'right', card: 'actions', srOnlyHeader: true },
  },
];
