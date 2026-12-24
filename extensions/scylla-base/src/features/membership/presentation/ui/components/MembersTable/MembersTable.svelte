<script lang="ts">
  import type { Snippet } from 'svelte';
  import UsersRoundIcon from '@lucide/svelte/icons/users-round';
  import { CARD_LAYOUT_WIDTH_PX, EmptyState, ListSkeleton, type EmptyStateAction } from '@scylla/ui';
  import { createCompactContainer } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import {
    Table,
    TableBody,
    TableCell,
    TableFrame,
    TableHead,
    TableHeader,
    TableRow,
  } from '@scylla/ui/primitives';
  import type { UserSummary } from '@base/features/user';
  import { membershipMessages } from '../../../messages/membership.messages.ts';
  import type { MemberRow as Member } from '../../../presenters/member-rows.presenter.ts';
  import { MEMBER_SKELETON_CARD } from '../member-card.ts';
  import {
    MEMBER_COLUMN_CLASS,
    PROJECT_ROLES_COLUMN_CLASS,
    WORKSPACE_ROLES_COLUMN_CLASS,
  } from './members-table.ts';
  import MemberRow from './MemberRow.svelte';

  interface Props {
    rows: readonly Member[];
    isLoading: boolean;
    userFor: (id: string) => UserSummary | undefined;
    /** The person who reads the page. */
    selfId?: string;
    canManage: boolean;
    onOpen: (row: Member) => void;
    onChangeRoles: (row: Member) => void;
    onRemove: (row: Member) => void;
    /** The title of an empty list: the tab decides it. */
    emptyTitle?: string;
    /** The add action of an empty list, for a person who can add. */
    emptyAction?: EmptyStateAction;
    /** Who can add, for a person who cannot. */
    emptyHint?: string;
    /** The state of a search with no match: it goes in the table, under its header. */
    noMatch?: Snippet;
  }

  let {
    rows,
    isLoading,
    userFor,
    selfId,
    canManage,
    onOpen,
    onChangeRoles,
    onRemove,
    emptyTitle,
    emptyAction,
    emptyHint,
    noMatch,
  }: Props = $props();

  /** Cards in a narrow box (a phone, or a tablet with its sidebar), where the table would scroll. */
  const layout = createCompactContainer(CARD_LAYOUT_WIDTH_PX);
</script>

{#snippet member(row: Member)}
  <MemberRow
    {row}
    user={userFor(row.actorId)}
    self={row.actorId === selfId}
    asCard={layout.isCompact}
    onOpen={() => onOpen(row)}
    onChangeRoles={canManage ? () => onChangeRoles(row) : undefined}
    onRemove={canManage ? () => onRemove(row) : undefined}
  />
{/snippet}

{#if isLoading}
  <ListSkeleton
    variant="table"
    rows={4}
    class="gap-3"
    rowClass={MEMBER_SKELETON_CARD}
  />
{:else if rows.length === 0 && !noMatch}
  <EmptyState
    icon={UsersRoundIcon}
    title={emptyTitle ?? t(membershipMessages.workspaceEmpty)}
    description={emptyHint}
    action={emptyAction}
  />
{:else}
<div {@attach layout.measure}>
{#if layout.isCompact}
  <div class="flex flex-col gap-3">
    {#each rows as row (row.actorId)}
      {@render member(row)}
    {:else}
      {@render noMatch?.()}
    {/each}
  </div>
{:else}
  <TableFrame class="@container">
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead class={MEMBER_COLUMN_CLASS}>{t(membershipMessages.member)}</TableHead>
          <TableHead class={cn('truncate', WORKSPACE_ROLES_COLUMN_CLASS)} data-hint={t(membershipMessages.workspaceRolesColumn)}>{t(membershipMessages.workspaceRolesColumn)}</TableHead>
          <TableHead class={cn('truncate', PROJECT_ROLES_COLUMN_CLASS)} data-hint={t(membershipMessages.projectRoles)}>{t(membershipMessages.projectRoles)}</TableHead>
          <!-- In a narrow frame, the roles have its room. -->
          <TableHead class="w-24 @max-3xl:hidden">{t(membershipMessages.added)}</TableHead>
          <TableHead class="w-16">
            <span class="sr-only">{t(membershipMessages.columnActions)}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {#each rows as row (row.actorId)}
          {@render member(row)}
        {:else}
          <!-- A plain row: only the state fades in. The state has the width of the frame (a
            container), and stays in view when the narrow frame scrolls the table. -->
          <tr>
            <TableCell colspan={5} class="p-0 whitespace-normal">
              <div class="sticky left-0 w-[100cqw]">{@render noMatch?.()}</div>
            </TableCell>
          </tr>
        {/each}
      </TableBody>
    </Table>
  </TableFrame>
{/if}
</div>
{/if}
