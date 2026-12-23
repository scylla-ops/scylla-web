import type { Snippet } from 'svelte';
import { renderSnippet } from '@tanstack/svelte-table';
import type { DataTableColumn } from '@scylla/ui';
import { t } from '@scylla/ui/i18n';
import type { SecretEntity } from '@base/features/secret/domain/entities/secret.entity.ts';
import { secretMessages } from '@base/features/secret/presentation/messages/secret.messages.ts';

/** The height of a card of the list, in px, for the skeleton of the page. */
export const SECRET_SKELETON_CARD_PX = 108;

export interface SecretCells {
  name: Snippet<[SecretEntity]>;
  createdAt: Snippet<[SecretEntity]>;
  actions: Snippet<[SecretEntity]>;
}

export const secretColumns = (cells: SecretCells): DataTableColumn<SecretEntity>[] => [
  {
    accessorKey: 'name',
    header: t(secretMessages.name),
    cell: ({ row }) => renderSnippet(cells.name, row.original),
    // No size: takes the space left, down to 240 px.
    minSize: 240,
    meta: { align: 'left', card: 'title' },
  },
  {
    accessorKey: 'createdAt',
    header: t(secretMessages.created),
    cell: ({ row }) => renderSnippet(cells.createdAt, row.original),
    size: 180,
    minSize: 160,
    meta: { align: 'center', card: 'meta' },
  },
  {
    id: 'actions',
    header: t(secretMessages.actions),
    cell: ({ row }) => renderSnippet(cells.actions, row.original),
    // `RowActions`: Edit (32), the gap (4) and the menu (32), in px-4.
    size: 100,
    minSize: 100,
    meta: { align: 'right', card: 'actions', srOnlyHeader: true },
  },
];
