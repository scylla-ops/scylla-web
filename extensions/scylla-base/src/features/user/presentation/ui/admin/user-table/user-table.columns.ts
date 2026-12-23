import type { Snippet } from 'svelte';
import { renderSnippet } from '@tanstack/svelte-table';
import type { DataTableColumn } from '@scylla/ui';
import { t } from '@scylla/ui/i18n';
import type { UserEntity } from '@base/features/user/domain/entities/user.entity.ts';
import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';

/**
 * The height of the card of a user with one workspace and no instance role, for the skeleton of
 * the page. Its texts need fewer lines in a wider box, at widths that change with the language
 * (measured).
 */
export const USER_SKELETON_CARD: Record<string, string> = {
  en: 'h-[138.5px] @min-[424px]:h-[116.5px] @min-[475px]:h-[112.5px] @min-[632px]:h-[90.5px]',
  fr: 'h-[138.5px] @min-[479px]:h-[116.5px] @min-[579px]:h-[112.5px]',
};

/** The `cardLayoutWidthOf` of these columns, in px: the skeleton is cards below it too. */
export const USER_CARDS_BELOW_PX = 678;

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
