<script lang="ts">
  import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
  import EyeIcon from '@lucide/svelte/icons/eye';
  import UserCogIcon from '@lucide/svelte/icons/user-cog';
  import UserMinusIcon from '@lucide/svelte/icons/user-minus';
  import UsersRoundIcon from '@lucide/svelte/icons/users-round';
  import {
    ContextMenu,
    EmptyState,
    ListSkeleton,
    type ContextMenuGroup,
    type EmptyStateAction,
  } from '@scylla/ui';
  import { intlLocale, t } from '@scylla/ui/i18n';
  import {
    Button,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
    Table,
    TableBody,
    TableCell,
    TableFrame,
    TableHead,
    TableHeader,
    TableRow,
  } from '@scylla/ui/primitives';
  import { Identity } from '@shared/presentation/ui';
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
    /** The title of an empty list: the tab or the search decides it. */
    emptyTitle?: string;
    /** The add action of an empty list, for a person who can add. */
    emptyAction?: EmptyStateAction;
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
          icon: UserCogIcon,
          dialog: true,
          onSelect: () => onChangeRoles(row),
        },
      ],
    },
    {
      items: [
        canManage && {
          label: t(membershipMessages.removeFromWorkspace),
          icon: UserMinusIcon,
          variant: 'destructive',
          dialog: true,
          onSelect: () => onRemove(row),
        },
      ],
    },
  ];

  /** The height of a row of the table, in px: the skeleton draws its rows with it. */
  const MEMBER_SKELETON_ROW_PX = 58;
  const chipClass =
    'whitespace-nowrap rounded-full border bg-muted px-2.5 py-0.5 text-xs font-medium';
</script>

{#if isLoading}
  <!-- The real table scrolls in a narrow box: the skeleton keeps the table form. -->
  <ListSkeleton variant="table" rows={5} rowHeight={MEMBER_SKELETON_ROW_PX} narrow="table" />
{:else if rows.length === 0}
  <EmptyState
    icon={UsersRoundIcon}
    title={emptyTitle ?? t(membershipMessages.workspaceEmpty)}
    action={emptyAction}
  />
{:else}
  <TableFrame>
    <Table class="min-w-[840px]">
      <TableHeader>
        <TableRow>
          <TableHead>{t(membershipMessages.member)}</TableHead>
          <TableHead>{t(membershipMessages.workspaceRolesColumn)}</TableHead>
          <TableHead>{t(membershipMessages.projectRoles)}</TableHead>
          <TableHead class="w-24">{t(membershipMessages.added)}</TableHead>
          <TableHead class="w-12"></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {#each rows as row (row.actorId)}
          <TableRow>
            <TableCell>
              <button type="button" class="text-left" onclick={() => onOpen(row)}>
                <Identity
                  profile={userFor(row.actorId) ?? memberProfile(row)}
                  kind={row.kind}
                  self={row.actorId === selfId}
                />
              </button>
            </TableCell>
            <TableCell class="whitespace-normal">
              <div class="flex flex-wrap gap-1.5">
                {#each row.workspaceRoles as role (role.role)}
                  <span class={chipClass}>{memberRoleName(role)}</span>
                {/each}
              </div>
            </TableCell>
            <TableCell class="whitespace-normal">
              <div class="flex flex-wrap gap-1.5">
                {#if row.allProjectsRoleKey}
                  <span class={chipClass}>{allProjectsRoleLabel(row.allProjectsRoleKey)}</span>
                {:else if row.projectRoles.length === 0}
                  <span class="text-xs text-muted-foreground">
                    {t(membershipMessages.noProjectRole)}
                  </span>
                {/if}
                {#each row.projectRoles as role (`${role.scopeId}-${role.role}`)}
                  <span class="whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium">
                    {role.scopeName} · {memberRoleName(role)}
                  </span>
                {/each}
              </div>
            </TableCell>
            <TableCell class="text-xs text-muted-foreground">
              {row.addedAt ? dateFormat.format(row.addedAt) : '—'}
            </TableCell>
            <TableCell>
              <ContextMenu groups={menuOf(row)} label={t(membershipMessages.memberActions)} />
              <DropdownMenu>
                <DropdownMenuTrigger>
                  {#snippet child({ props })}
                    <Button
                      {...props}
                      variant="ghost"
                      size="icon"
                      aria-label={t(membershipMessages.memberActions)}
                    >
                      <EllipsisIcon class="size-4" />
                    </Button>
                  {/snippet}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => onOpen(row)}>
                    {t(membershipMessages.seeAccess)}
                  </DropdownMenuItem>
                  {#if canManage}
                    <DropdownMenuItem onSelect={() => onChangeRoles(row)}>
                      {t(membershipMessages.changeRoles)}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => onRemove(row)}>
                      {t(membershipMessages.removeFromWorkspace)}
                    </DropdownMenuItem>
                  {/if}
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        {/each}
      </TableBody>
    </Table>
  </TableFrame>
{/if}
