<script lang="ts">
  import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
  import LockIcon from '@lucide/svelte/icons/lock';
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import { TruncatedText } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { TableCell, TableRow } from '@scylla/ui/primitives';
  import type { RoleEntity } from '../../../domain/entities/role.entity.ts';
  import type { CatalogArea } from '../../../domain/structs/catalog.struct.ts';
  import { levelLabels, rolesMessages } from '../../messages/roles.messages.ts';
  import { roleDescription, roleName } from '../../role-labels.ts';
  import HolderStack from './HolderStack/HolderStack.svelte';
  import LevelTile from './LevelTile.svelte';
  import RolePermissions from './RolePermissions/RolePermissions.svelte';

  interface Props {
    role: RoleEntity;
    /** Unset when the catalog did not load: the row shows no summary of the permissions. */
    areas?: readonly CatalogArea[];
    workspaceId?: string;
    canSeeHolders: boolean;
    onOpen: (key: string) => void;
  }

  let { role, areas, workspaceId, canSeeHolders, onOpen }: Props = $props();

  const name = $derived(roleName(role));
  const level = $derived(t(levelLabels[role.level]));
  const description = $derived(roleDescription(role));
</script>

<TableRow class="h-14" onclick={() => onOpen(role.key)}>
  <TableCell>
    <div class="flex items-center gap-3.5">
      <LevelTile level={role.level} />
      <div class="flex min-w-0 flex-col">
        <div class="flex min-w-0 items-center gap-2">
          <button
            type="button"
            class="min-w-0 truncate text-left font-medium text-foreground hover:underline"
            data-hint={name}
            onclick={event => {
              event.stopPropagation();
              onOpen(role.key);
            }}
          >
            {name}
          </button>
          {#if role.builtin}
            <span class="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
              <LockIcon class="size-3" />
              {t(rolesMessages.builtIn)}
            </span>
          {:else}
            <span
              class="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary/14 py-0.5 pr-2 pl-1.5 text-xs font-medium text-primary"
            >
              <PencilIcon class="size-[11px]" />
              {t(rolesMessages.custom)}
            </span>
          {/if}
        </div>
        <TruncatedText
          class="text-xs text-muted-foreground"
          tooltip={description ? `${level} · ${description}` : level}
        >
          <span class="font-medium text-foreground">{level}</span>
          {#if description}
            · {description}
          {/if}
        </TruncatedText>
      </div>
    </div>
  </TableCell>
  <TableCell class="pl-0"><RolePermissions {role} {areas} /></TableCell>
  <TableCell class="pl-0">
    <HolderStack {role} {workspaceId} {canSeeHolders} />
  </TableCell>
  <TableCell class="pl-0 text-muted-foreground">
    <ChevronRightIcon class="size-4" />
  </TableCell>
</TableRow>
