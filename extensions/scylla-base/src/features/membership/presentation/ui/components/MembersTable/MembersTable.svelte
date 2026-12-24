<script lang="ts">
  import type { Snippet } from 'svelte';
  import EyeIcon from '@lucide/svelte/icons/eye';
  import ShieldCheckIcon from '@lucide/svelte/icons/shield-check';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import UsersRoundIcon from '@lucide/svelte/icons/users-round';
  import {
    ContextMenu,
    EmptyState,
    ListSkeleton,
    RowActions,
    type ContextMenuGroup,
    type EmptyStateAction,
  } from '@scylla/ui';
  import { intlLocale, t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import {
    DropdownMenuItem,
    DropdownMenuSeparator,
    Table,
    TableBody,
    TableCell,
    TableFrame,
    TableHead,
    TableHeader,
    TableRow,
    TABLE_NAME_COLUMN_CLASS,
    TABLE_TEXT_COLUMN_CLASS,
  } from '@scylla/ui/primitives';
  import { Identity, userName } from '@shared/presentation/ui';
  import type { UserSummary } from '@base/features/user';
  import { membershipMessages } from '../../../messages/membership.messages.ts';
  import { allProjectsRoleLabel, memberRoleName } from '../../../presenters/member-role-name.ts';
  import { memberProfile, type MemberRow } from '../../../presenters/member-rows.presenter.ts';

  interface Props {
    rows: readonly MemberRow[];
    isLoading: boolean;
    userFor: (id: string) => UserSummary | undefined;
    /** The person who reads the page. */
    selfId?: string;
    canManage: boolean;
    onOpen: (row: MemberRow) => void;
    onChangeRoles: (row: MemberRow) => void;
    onRemove: (row: MemberRow) => void;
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

  const dateFormat = $derived(
    new Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'short' }),
  );
  // The menu of a right click on a row: the actions of its kebab menu.
  const menuOf = (row: MemberRow): ContextMenuGroup[] => [
    {
      items: [
        { label: t(membershipMessages.seeAccess), icon: EyeIcon, onSelect: () => onOpen(row) },
        canManage && {
          label: t(membershipMessages.changeRoles),
          icon: ShieldCheckIcon,
          onSelect: () => onChangeRoles(row),
        },
      ],
    },
    {
      items: [
        canManage && {
          label: t(membershipMessages.removeFromWorkspace),
          icon: Trash2Icon,
          variant: 'destructive',
          onSelect: () => onRemove(row),
        },
      ],
    },
  ];

  const chipClass =
    'max-w-full truncate rounded-full border bg-muted px-2.5 py-0.5 text-xs font-medium';
</script>

{#if isLoading}
  <!-- The real table scrolls in a narrow box: the skeleton keeps the table form. -->
  <ListSkeleton variant="table" rows={5} narrow="table" />
{:else if rows.length === 0 && !noMatch}
  <EmptyState
    icon={UsersRoundIcon}
    title={emptyTitle ?? t(membershipMessages.workspaceEmpty)}
    description={emptyHint}
    action={emptyAction}
  />
{:else}
  <TableFrame class="@container">
    <Table class="min-w-[640px]">
      <TableHeader>
        <TableRow>
          <TableHead class={TABLE_NAME_COLUMN_CLASS}>{t(membershipMessages.member)}</TableHead>
          <TableHead class={cn('truncate', TABLE_TEXT_COLUMN_CLASS)} title={t(membershipMessages.workspaceRolesColumn)}>{t(membershipMessages.workspaceRolesColumn)}</TableHead>
          <TableHead class={cn('truncate', TABLE_TEXT_COLUMN_CLASS)} title={t(membershipMessages.projectRoles)}>{t(membershipMessages.projectRoles)}</TableHead>
          <TableHead class="w-24">{t(membershipMessages.added)}</TableHead>
          <TableHead class="w-16">
            <span class="sr-only">{t(membershipMessages.columnActions)}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {#each rows as row (row.actorId)}
          {@const profile = userFor(row.actorId) ?? memberProfile(row)}
          <TableRow class="h-14">
            <TableCell class={TABLE_NAME_COLUMN_CLASS}>
              <button
                type="button"
                class="block max-w-full text-left"
                onclick={() => onOpen(row)}
              >
                <Identity {profile} kind={row.kind} self={row.actorId === selfId} />
              </button>
            </TableCell>
            <TableCell class={cn('whitespace-normal', TABLE_TEXT_COLUMN_CLASS)}>
              <div class="flex flex-wrap gap-1.5">
                {#each row.workspaceRoles as role (role.role)}
                  <span class={chipClass} title={memberRoleName(role)}>{memberRoleName(role)}</span>
                {/each}
              </div>
            </TableCell>
            <TableCell class={cn('whitespace-normal', TABLE_TEXT_COLUMN_CLASS)}>
              <div class="flex flex-wrap gap-1.5">
                {#if row.allProjectsRoleKey}
                  {@const label = allProjectsRoleLabel(row.allProjectsRoleKey)}
                  <span class={chipClass} title={label}>{label}</span>
                {:else if row.projectRoles.length === 0}
                  <span class="text-xs text-muted-foreground">
                    {t(membershipMessages.noProjectRole)}
                  </span>
                {/if}
                {#each row.projectRoles as role (`${role.scopeId}-${role.role}`)}
                  {@const label = `${role.scopeName} · ${memberRoleName(role)}`}
                  <span
                    class="max-w-full truncate rounded-full border px-2.5 py-0.5 text-xs font-medium"
                    title={label}
                  >
                    {label}
                  </span>
                {/each}
              </div>
            </TableCell>
            <TableCell class="text-xs text-muted-foreground">
              {row.addedAt ? dateFormat.format(row.addedAt) : '—'}
            </TableCell>
            <TableCell>
              <ContextMenu groups={menuOf(row)} label={userName(profile)} />
              <RowActions name={userName(profile)} menuClass="w-60">
                <DropdownMenuItem onSelect={() => onOpen(row)}>
                  <EyeIcon />
                  {t(membershipMessages.seeAccess)}
                </DropdownMenuItem>
                {#if canManage}
                  <DropdownMenuItem onSelect={() => onChangeRoles(row)}>
                    <ShieldCheckIcon />
                    {t(membershipMessages.changeRoles)}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => onRemove(row)}>
                    <Trash2Icon />
                    {t(membershipMessages.removeFromWorkspace)}
                  </DropdownMenuItem>
                {/if}
              </RowActions>
            </TableCell>
          </TableRow>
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
