import type { Snippet } from 'svelte';
import { renderSnippet } from '@tanstack/svelte-table';
import type { DataTableColumn } from '@scylla/ui';
import { t } from '@scylla/ui/i18n';
import type { UserEntity } from '@base/features/user/domain/entities/user.entity.ts';
import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';

export interface UserCells {
  identity: Snippet<[UserEntity]>;
  roles: Snippet<[UserEntity]>;
  workspaces: Snippet<[UserEntity]>;
  lastSignIn: Snippet<[UserEntity]>;
  actions: Snippet<[UserEntity]>;
}

/** The columns with no size share the free width in equal parts. */
export const userColumns = (cells: UserCells): DataTableColumn<UserEntity>[] => [
  {
    id: 'identity',
    header: t(userMessages.user),
    cell: ({ row }) => renderSnippet(cells.identity, row.original),
    minSize: 196,
    meta: { align: 'left', card: 'title' },
  },
  {
    id: 'roles',
    header: t(userMessages.instanceRoles),
    cell: ({ row }) => renderSnippet(cells.roles, row.original),
    minSize: 148,
    meta: { align: 'left' },
  },
  {
    id: 'workspaces',
    header: t(userMessages.workspaces),
    cell: ({ row }) => renderSnippet(cells.workspaces, row.original),
    minSize: 160,
    meta: { align: 'left' },
  },
  {
    id: 'lastSignIn',
    header: t(userMessages.lastSignIn),
    cell: ({ row }) => renderSnippet(cells.lastSignIn, row.original),
    size: 96,
    minSize: 96,
    meta: { align: 'left', card: 'meta', class: 'px-2' },
  },
  {
    id: 'actions',
    header: t(userMessages.actions),
    cell: ({ row }) => renderSnippet(cells.actions, row.original),
    // The menu of `RowActions` (32), in px-4.
    size: 64,
    minSize: 64,
    meta: { align: 'right', card: 'actions', srOnlyHeader: true },
  },
];
