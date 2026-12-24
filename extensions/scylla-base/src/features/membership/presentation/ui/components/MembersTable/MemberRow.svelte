<script lang="ts">
  import EyeIcon from '@lucide/svelte/icons/eye';
  import ShieldCheckIcon from '@lucide/svelte/icons/shield-check';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { ContextMenu, RowActions, type ContextMenuGroup } from '@scylla/ui';
  import { intlLocale, t } from '@scylla/ui/i18n';
  import {
    Badge,
    DropdownMenuItem,
    DropdownMenuSeparator,
    TableCell,
    TableRow,
  } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';
  import type { UserSummary } from '@base/features/user';
  import { Identity, userName } from '@shared/presentation/ui';
  import { NO_VALUE } from '@shared/utils/date-utils.ts';
  import { membershipMessages } from '../../../messages/membership.messages.ts';
  import { allProjectsRoleLabel, memberRoleName } from '../../../presenters/member-role-name.ts';
  import {
    memberProfile,
    type MemberRow as Member,
  } from '../../../presenters/member-rows.presenter.ts';
  import { MEMBER_CARD_CLASS } from '../member-card.ts';
  import {
    MEMBER_COLUMN_CLASS,
    PROJECT_ROLES_COLUMN_CLASS,
    WORKSPACE_ROLES_COLUMN_CLASS,
  } from './members-table.ts';

  interface Props {
    row: Member;
    /** The person of the row, when the reader can list the users. */
    user?: UserSummary;
    self: boolean;
    /** A card on a phone: no table fits there. */
    asCard?: boolean;
    onOpen: () => void;
    /** Absent: the reader may not change the roles. */
    onChangeRoles?: () => void;
    onRemove?: () => void;
  }

  let { row, user, self, asCard = false, onOpen, onChangeRoles, onRemove }: Props = $props();

  const profile = $derived(user ?? memberProfile(row));
  const dateFormat = $derived(
    new Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'short' }),
  );
  // The menu of a right click on a row: the actions of its kebab menu.
  const menu: ContextMenuGroup[] = $derived([
    {
      items: [
        { label: t(membershipMessages.seeAccess), icon: EyeIcon, onSelect: onOpen },
        onChangeRoles && {
          label: t(membershipMessages.changeRoles),
          icon: ShieldCheckIcon,
          onSelect: onChangeRoles,
        },
      ],
    },
    {
      items: [
        onRemove && {
          label: t(membershipMessages.removeFromWorkspace),
          icon: Trash2Icon,
          variant: 'destructive',
          onSelect: onRemove,
        },
      ],
    },
  ]);
</script>

{#snippet identity()}
  <button type="button" class="block max-w-full min-w-0 text-left" onclick={onOpen}>
    <Identity {profile} kind={row.kind} {self} />
  </button>
{/snippet}

{#snippet chip(label: string, variant: 'secondary' | 'outline')}
  <Badge {variant} class="max-w-full">
    <span class="-my-px truncate py-px" data-hint={label}>{label}</span>
  </Badge>
{/snippet}

{#snippet workspaceRoles()}
  {#each row.workspaceRoles as role (role.role)}
    {@render chip(memberRoleName(role), 'secondary')}
  {/each}
{/snippet}

{#snippet projectRoles()}
  {#if row.allProjectsRoleKey}
    {@const label = allProjectsRoleLabel(row.allProjectsRoleKey)}
    {@render chip(label, 'secondary')}
  {/if}
  {#each row.projectRoles as role (`${role.scopeId}-${role.role}`)}
    {@const label = `${role.scopeName} · ${memberRoleName(role)}`}
    {@render chip(label, 'outline')}
  {/each}
{/snippet}

{#snippet actions()}
  <ContextMenu groups={menu} label={userName(profile)} />
  <RowActions name={userName(profile)} menuClass="w-60" class="shrink-0">
    <DropdownMenuItem onSelect={onOpen}>
      <EyeIcon />
      {t(membershipMessages.seeAccess)}
    </DropdownMenuItem>
    {#if onChangeRoles}
      <DropdownMenuItem onSelect={onChangeRoles}>
        <ShieldCheckIcon />
        {t(membershipMessages.changeRoles)}
      </DropdownMenuItem>
    {/if}
    {#if onRemove}
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onSelect={onRemove}>
        <Trash2Icon />
        {t(membershipMessages.removeFromWorkspace)}
      </DropdownMenuItem>
    {/if}
  </RowActions>
{/snippet}

{#if asCard}
  <article data-context-menu-target class={MEMBER_CARD_CLASS}>
    <div class="flex items-center justify-between gap-2">
      {@render identity()}
      {@render actions()}
    </div>
    <div class="flex min-w-0 flex-wrap gap-1.5">
      {@render workspaceRoles()}
      {@render projectRoles()}
    </div>
  </article>
{:else}
  <TableRow class="h-14">
    <TableCell class={MEMBER_COLUMN_CLASS}>{@render identity()}</TableCell>
    <TableCell class={cn('whitespace-normal', WORKSPACE_ROLES_COLUMN_CLASS)}>
      <div class="flex flex-wrap gap-1.5">{@render workspaceRoles()}</div>
    </TableCell>
    <TableCell class={cn('whitespace-normal', PROJECT_ROLES_COLUMN_CLASS)}>
      <div class="flex flex-wrap gap-1.5">
        {#if !row.allProjectsRoleKey && row.projectRoles.length === 0}
          <span class="text-xs text-muted-foreground">{t(membershipMessages.noProjectRole)}</span>
        {/if}
        {@render projectRoles()}
      </div>
    </TableCell>
    <TableCell class="text-xs text-muted-foreground @max-3xl:hidden">
      {row.addedAt ? dateFormat.format(row.addedAt) : NO_VALUE}
    </TableCell>
    <TableCell>{@render actions()}</TableCell>
  </TableRow>
{/if}
