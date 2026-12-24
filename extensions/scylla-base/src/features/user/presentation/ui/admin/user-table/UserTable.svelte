<script lang="ts">
  import type { Snippet } from 'svelte';
  import EyeIcon from '@lucide/svelte/icons/eye';
  import ShieldCheckIcon from '@lucide/svelte/icons/shield-check';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import { DataTable, RowActions } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Badge, DropdownMenuItem, DropdownMenuSeparator } from '@scylla/ui/primitives';
  import { imageUrl } from '@platform/grpc';
  import { Identity, userName, WorkspaceIcon } from '@shared/presentation/ui';
  import { getRelativeTime } from '@shared/utils/date-utils.ts';
  import type { UserEntity } from '@base/features/user/domain/entities/user.entity.ts';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
  import { userColumns } from './user-table.columns.ts';

  interface Props {
    data?: UserEntity[];
    canChangeRoles: boolean;
    canDelete: (user: UserEntity) => boolean;
    onChangeRoles: (user: UserEntity) => void;
    onDelete: (user: UserEntity) => void;
    onView: (user: UserEntity) => void;
    /** The account of the session: its row shows the avatar of the reader. */
    selfId?: string;
    /** The state of a table with no row, under its header. */
    empty?: Snippet;
  }

  let {
    data,
    canChangeRoles,
    canDelete,
    onChangeRoles,
    onDelete,
    onView,
    selfId,
    empty,
  }: Props = $props();

  const columns = $derived(
    userColumns({
      identity: identityCell,
      roles: rolesCell,
      workspaces: workspacesCell,
      lastSignIn: lastSignInCell,
      actions: actionsCell,
    }),
  );
</script>

{#snippet identityCell(user: UserEntity)}
  <Identity profile={user} self={user.id === selfId} class="w-full" />
{/snippet}

{#snippet rolesCell(user: UserEntity)}
  {#if user.instanceRoles?.length}
    <span class="flex min-w-0 flex-wrap gap-1.5">
      {#each user.instanceRoles as role (role.key)}
        <Badge variant="secondary" class="max-w-full"><span class="truncate" title={role.name}>{role.name}</span></Badge>
      {/each}
    </span>
  {:else}
    <span class="text-xs text-muted-foreground">{t(userMessages.noInstanceRole)}</span>
  {/if}
{/snippet}

{#snippet workspacesCell(user: UserEntity)}
  {#if user.workspaceDetails?.length}
    <!-- One line for each workspace: its icon, its name, and who owns it. -->
    <ul class="flex min-w-0 flex-col gap-1">
      {#each user.workspaceDetails as workspace (workspace.id)}
        <li data-part="user-workspace" class="flex min-w-0 items-center gap-1.5">
          <WorkspaceIcon icon={workspace.icon} {imageUrl} size={16} />
          <span class="truncate" title={workspace.name}>{workspace.name}</span>
          {#if workspace.owner}
            <Badge variant="secondary" class="shrink-0 rounded-full px-1.5 py-0 text-[11px] font-medium">
              {t(userMessages.workspaceOwner)}
            </Badge>
          {:else if workspace.ownerName}
            <span class="min-w-0 shrink truncate text-xs text-muted-foreground">
              {t(userMessages.ownedBy(workspace.ownerName))}
            </span>
          {/if}
        </li>
      {/each}
    </ul>
  {:else}
    {@const names = user.workspaces?.join(', ')}
    <span class="block truncate" title={names}>{names}</span>
  {/if}
{/snippet}

{#snippet lastSignInCell(user: UserEntity)}
  <span class="block truncate text-xs text-muted-foreground">
    {user.lastSignInAt ? getRelativeTime(user.lastSignInAt) : t(userMessages.neverSignedIn)}
  </span>
{/snippet}

{#snippet actionsCell(user: UserEntity)}
  <RowActions name={userName(user)} menuClass="w-60">
    {#if canChangeRoles}
      <DropdownMenuItem onSelect={() => onChangeRoles(user)}>
        <ShieldCheckIcon />
        {t(userMessages.changeInstanceRoles)}
      </DropdownMenuItem>
    {/if}
    <DropdownMenuItem onSelect={() => onView(user)}>
      <EyeIcon />
      {t(userMessages.openUser)}
    </DropdownMenuItem>
    {#if canDelete(user)}
      <DropdownMenuSeparator />
      <DropdownMenuItem variant="destructive" onSelect={() => onDelete(user)}>
        <Trash2Icon />
        {t(userMessages.deleteUser)}
      </DropdownMenuItem>
    {/if}
  </RowActions>
{/snippet}

<DataTable
  {columns}
  data={data ?? []}
  getRowId={(user, index) => user.id || index.toString()}
  alignRowsCenter
  {empty}
/>
