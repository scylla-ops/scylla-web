<script lang="ts">
  import CheckIcon from '@lucide/svelte/icons/check';
  import FolderIcon from '@lucide/svelte/icons/folder';
  import FolderInputIcon from '@lucide/svelte/icons/folder-input';
  import FolderPlusIcon from '@lucide/svelte/icons/folder-plus';
  import PinIcon from '@lucide/svelte/icons/pin';
  import { ColorGlyph } from '@scylla/ui';
  import {
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuSub,
    DropdownMenuSubContent,
    DropdownMenuSubTrigger,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import type { ProjectGroupEntity } from '@base/features/project/domain/entities/project-group.entity.ts';
  import type { ProjectEntity } from '@base/features/project/domain/entities/project.entity.ts';
  import { projectMessages } from '@base/features/project/presentation/messages/project.messages.ts';

  interface Props {
    project: ProjectEntity;
    groups: readonly ProjectGroupEntity[];
    /** « New group… »: the dialog is out of the menu, so that it stays when the menu closes. */
    onNewGroup: () => void;
    /** Moves the project to a group, or out of its group with no `groupId`. */
    onMove: (groupId: string | undefined, name: string) => void;
    /** The project is in the pins of the person. */
    pinned?: boolean;
    /** The item « Pinned ». */
    onPin?: () => void;
  }

  let { project, groups, onNewGroup, onMove, pinned = false, onPin }: Props = $props();
</script>

{#snippet target(groupId: string | undefined, name: string, color?: string)}
  <DropdownMenuItem onSelect={() => onMove(groupId, name)}>
    <!-- The folder of each group in its color, as on the page and in the sidebar. -->
    <ColorGlyph icon={FolderIcon} {color} />
    <span class="min-w-0 flex-1 truncate">{name}</span>
    {#if groupId === project.groupId}
      <CheckIcon class="size-4" aria-label={t(projectMessages.currentGroup)} />
    {/if}
  </DropdownMenuItem>
{/snippet}

{#snippet pins()}
  <DropdownMenuItem onSelect={onPin}>
    <PinIcon class="size-4" aria-hidden="true" />
    <span class="min-w-0 flex-1 truncate">{t(projectMessages.pinned)}</span>
    {#if pinned}
      <CheckIcon class="size-4" aria-label={t(projectMessages.currentPin)} />
    {/if}
  </DropdownMenuItem>
{/snippet}

<DropdownMenuSub>
  <DropdownMenuSubTrigger>
    <FolderInputIcon class="size-4" aria-hidden="true" />
    {t(projectMessages.moveToGroup)}
  </DropdownMenuSubTrigger>
  <DropdownMenuSubContent class="w-[200px]">
    {#if onPin}
      {@render pins()}
      <DropdownMenuSeparator />
    {/if}
    {#each groups as group (group.id)}
      {@render target(group.id, group.name, group.color)}
    {/each}
    {@render target(undefined, t(projectMessages.ungrouped))}
    <DropdownMenuSeparator />
    <DropdownMenuItem onSelect={onNewGroup}>
      <FolderPlusIcon class="size-4" aria-hidden="true" />
      {t(projectMessages.newGroupMenu)}
    </DropdownMenuItem>
  </DropdownMenuSubContent>
</DropdownMenuSub>
