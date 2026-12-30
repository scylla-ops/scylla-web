<script lang="ts">
  import ArrowDownIcon from '@lucide/svelte/icons/arrow-down';
  import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';
  import CopyIcon from '@lucide/svelte/icons/copy';
  import EllipsisIcon from '@lucide/svelte/icons/ellipsis';
  import FolderIcon from '@lucide/svelte/icons/folder';
  import FolderInputIcon from '@lucide/svelte/icons/folder-input';
  import FolderPlusIcon from '@lucide/svelte/icons/folder-plus';
  import PaletteIcon from '@lucide/svelte/icons/palette';
  import PencilIcon from '@lucide/svelte/icons/pencil';
  import PinIcon from '@lucide/svelte/icons/pin';
  import Trash2Icon from '@lucide/svelte/icons/trash-2';
  import WorkflowIcon from '@lucide/svelte/icons/workflow';
  import { can, Permission } from '@platform/authz';
  import { contextStore, scyllaNavigate } from '@platform/context';
  import { createMutation } from '@scylla/core-sdk';
  import {
    ConfirmOperationAlertDialog,
    ContextMenu,
    type ContextMenuAction,
    type ContextMenuGroup,
  } from '@scylla/ui';
  import {
    buttonVariants,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn, toast } from '@scylla/ui/utils';
  import type { ProjectEntity } from '@base/features/project/domain/entities/project.entity.ts';
  import { ToastMessages } from '@shared/utils/toast-messages.ts';
  import { projectMessages } from '@base/features/project/presentation/messages/project.messages.ts';
  import {
    homeOf,
    PINS,
    type SectionKey,
  } from '@base/features/project/presentation/presenters/project-sections.presenter.ts';
  import { projectGroupMutations } from '../../project-group.queries.ts';
  import { projectMutations } from '../../project.queries.ts';
  import EditProjectDialog from '../EditProjectDialog/EditProjectDialog.svelte';
  import ProjectIconDialog from '../ProjectIconDialog/ProjectIconDialog.svelte';
  import { getProjectLayout } from '../project-layout.context.ts';
  import NewGroupDialog from './NewGroupDialog.svelte';
  import ProjectGroupSubmenu from './ProjectGroupSubmenu.svelte';

  interface Props {
    project: ProjectEntity;
    /** The section of the card on the projects page. */
    section?: SectionKey;
    /** Hidden at rest on a screen with a mouse: the card shows it on hover and on focus. */
    class?: string;
  }

  let { project, section, class: className }: Props = $props();

  const layout = getProjectLayout();

  const canEdit = $derived(can(Permission.UPDATE_PROJECT, { projectId: project.id }));
  const canDelete = $derived(can(Permission.DELETE_PROJECT, { projectId: project.id }));
  const canCreate = $derived(can(Permission.CREATE_PROJECT, { workspaceId: project.workspaceId }));
  const canCreatePipeline = $derived(can(Permission.CREATE_PIPELINE, { projectId: project.id }));
  const pinned = $derived(layout?.isPinned(project.id) ?? false);
  // The order of the pins belongs to the person; the order of a group needs the edit right.
  const arranges = $derived(
    !!layout?.canArrange && section !== undefined && (section === PINS || canEdit),
  );
  const neighbors = $derived(
    arranges && section !== undefined ? layout?.neighbors(section, project.id) : undefined,
  );

  const deleteProject = createMutation(() => projectMutations.remove());
  const duplicateProject = createMutation(() => projectGroupMutations.duplicate());
  const move = createMutation(() => projectGroupMutations.move());

  let editOpen = $state(false);
  let iconOpen = $state(false);
  let newGroupOpen = $state(false);
  let deleteOpen = $state(false);

  // `mutateAsync`: the card is off the list before the end, and a callback of `mutate` goes with it.
  const confirmDelete = async () => {
    try {
      await deleteProject.mutateAsync(project.id);
      toast.success(t(ToastMessages.PROJECT_DELETE));
    } catch {
      // The global mutation handler toasts the error.
    } finally {
      deleteOpen = false;
    }
  };
  // The copy comes just after the project, in its group.
  const duplicate = () =>
    duplicateProject.mutate({
      project,
      beforeId: layout?.neighbors(homeOf(project.groupId), project.id).next,
    });

  /** The project goes last in the group. */
  const moveTo = (groupId: string | undefined, name: string) => {
    if (groupId === project.groupId) {
      toast.info(t(projectMessages.alreadyIn(name)));
      return;
    }
    move.mutate([{ id: project.id, groupId }], {
      onSuccess: () => toast.success(t(projectMessages.movedTo(name))),
    });
  };
  // « Pinned » in the groups: with the pin already there, the menu only says so.
  const pinFromGroups = () => {
    if (pinned) toast.info(t(projectMessages.alreadyPinned));
    else layout?.togglePin(project.id);
  };

  /** The editor of a new pipeline, in this project. */
  const newPipeline = () => {
    contextStore.getState().setProject(project.id, project.name);
    scyllaNavigate.goToCreatePipeline();
  };

  const head = $derived(!!layout || canEdit);
  const moves = $derived((!!layout && canEdit) || arranges);
  const edits = $derived(canEdit || (!!layout && canCreate));

  const groupTarget = (
    groupId: string | undefined,
    name: string,
    color?: string,
  ): ContextMenuAction => ({
    label: name,
    icon: FolderIcon,
    iconColor: color,
    checked: groupId === project.groupId,
    onSelect: () => moveTo(groupId, name),
  });

  // The menu of a right click on the card: the items of the kebab menu, in the same order.
  const menu: ContextMenuGroup[] = $derived([
    {
      items: [
        canCreatePipeline && {
          label: t(projectMessages.newPipeline),
          icon: WorkflowIcon,
          onSelect: newPipeline,
        },
      ],
    },
    {
      items: [
        layout && {
          label: t(pinned ? projectMessages.unpin : projectMessages.pin),
          icon: PinIcon,
          onSelect: () => layout.togglePin(project.id),
        },
        canEdit && {
          label: t(projectMessages.changeIcon),
          icon: PaletteIcon,
          onSelect: () => (iconOpen = true),
        },
      ],
    },
    {
      items: [
        layout &&
          canEdit && {
            label: t(projectMessages.moveToGroup),
            icon: FolderInputIcon,
            groups: [
              {
                items: [
                  { label: t(projectMessages.pinned), icon: PinIcon, checked: pinned, onSelect: pinFromGroups },
                ],
              },
              {
                items: [
                  ...layout.groups.map(group => groupTarget(group.id, group.name, group.color)),
                  groupTarget(undefined, t(projectMessages.ungrouped)),
                ],
              },
              {
                items: [
                  {
                    label: t(projectMessages.newGroupMenu),
                    icon: FolderPlusIcon,
                    onSelect: () => (newGroupOpen = true),
                  },
                ],
              },
            ],
          },
        arranges &&
          section !== undefined &&
          layout && {
            label: t(projectMessages.moveUp),
            icon: ArrowUpIcon,
            disabled: !neighbors?.previous,
            onSelect: () => layout.moveUp(section, project),
          },
        arranges &&
          section !== undefined &&
          layout && {
            label: t(projectMessages.moveDown),
            icon: ArrowDownIcon,
            disabled: !neighbors?.next,
            onSelect: () => layout.moveDown(section, project),
          },
      ],
    },
    {
      items: [
        canEdit && {
          label: t(projectMessages.editTitle),
          icon: PencilIcon,
          onSelect: () => (editOpen = true),
        },
        layout &&
          canCreate && {
            label: t(projectMessages.duplicate),
            icon: CopyIcon,
            disabled: duplicateProject.isPending,
            onSelect: duplicate,
          },
      ],
    },
    {
      items: [
        canDelete && {
          label: t(projectMessages.delete),
          icon: Trash2Icon,
          variant: 'destructive',
          onSelect: () => (deleteOpen = true),
        },
      ],
    },
  ]);
</script>

<!-- The actions of one project: a new pipeline, the pin, the icon, the group and the place, the edit, the delete. -->
{#if canCreatePipeline || head || moves || edits || canDelete}
  <ContextMenu groups={menu} target="[data-project-id]" label={project.name} />
  <DropdownMenu>
    <DropdownMenuTrigger
      class={cn(
        buttonVariants({ variant: 'ghost', size: 'icon' }),
        'size-8 rounded-full max-md:size-11',
        className,
      )}
      onclick={(event: MouseEvent) => event.stopPropagation()}
    >
      <EllipsisIcon class="size-4" aria-hidden="true" />
      <span class="sr-only">{t(projectMessages.projectMenuOf(project.name))}</span>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-60">
      {#if canCreatePipeline}
        <DropdownMenuItem onSelect={newPipeline}>
          <WorkflowIcon class="size-4" aria-hidden="true" />
          {t(projectMessages.newPipeline)}
        </DropdownMenuItem>
      {/if}

      {#if canCreatePipeline && head}<DropdownMenuSeparator />{/if}
      {#if layout}
        <DropdownMenuItem onSelect={() => layout.togglePin(project.id)}>
          <PinIcon class="size-4" aria-hidden="true" />
          {t(pinned ? projectMessages.unpin : projectMessages.pin)}
        </DropdownMenuItem>
      {/if}
      {#if canEdit}
        <DropdownMenuItem onSelect={() => (iconOpen = true)}>
          <PaletteIcon class="size-4" aria-hidden="true" />
          {t(projectMessages.changeIcon)}
        </DropdownMenuItem>
      {/if}

      {#if (canCreatePipeline || head) && moves}<DropdownMenuSeparator />{/if}
      {#if layout && canEdit}
        <ProjectGroupSubmenu
          {project}
          groups={layout.groups}
          {pinned}
          onPin={pinFromGroups}
          onMove={moveTo}
          onNewGroup={() => (newGroupOpen = true)}
        />
      {/if}
      {#if arranges && section !== undefined && layout}
        <DropdownMenuItem
          disabled={!neighbors?.previous}
          onSelect={() => layout.moveUp(section, project)}
        >
          <ArrowUpIcon class="size-4" aria-hidden="true" />
          {t(projectMessages.moveUp)}
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={!neighbors?.next}
          onSelect={() => layout.moveDown(section, project)}
        >
          <ArrowDownIcon class="size-4" aria-hidden="true" />
          {t(projectMessages.moveDown)}
        </DropdownMenuItem>
      {/if}

      {#if (canCreatePipeline || head || moves) && edits}<DropdownMenuSeparator />{/if}
      {#if canEdit}
        <DropdownMenuItem onSelect={() => (editOpen = true)}>
          <PencilIcon class="size-4" aria-hidden="true" />
          {t(projectMessages.editTitle)}
        </DropdownMenuItem>
      {/if}
      {#if layout && canCreate}
        <DropdownMenuItem disabled={duplicateProject.isPending} onSelect={duplicate}>
          <CopyIcon class="size-4" aria-hidden="true" />
          {t(projectMessages.duplicate)}
        </DropdownMenuItem>
      {/if}

      {#if (canCreatePipeline || head || moves || edits) && canDelete}<DropdownMenuSeparator />{/if}
      {#if canDelete}
        <DropdownMenuItem variant="destructive" onSelect={() => (deleteOpen = true)}>
          <Trash2Icon class="size-4" aria-hidden="true" />
          {t(projectMessages.delete)}
        </DropdownMenuItem>
      {/if}
    </DropdownMenuContent>
  </DropdownMenu>

  <EditProjectDialog open={editOpen} setOpen={open => (editOpen = open)} {project} />
  {#if canEdit}
    <ProjectIconDialog open={iconOpen} onOpenChange={open => (iconOpen = open)} {project} />
  {/if}
  {#if layout && canEdit}
    <NewGroupDialog open={newGroupOpen} setOpen={open => (newGroupOpen = open)} {project} />
  {/if}
  <ConfirmOperationAlertDialog
    open={deleteOpen}
    onOpenChange={open => (deleteOpen = open)}
    onContinue={confirmDelete}
    title={t(projectMessages.deleteTitle(project.name))}
    description={t(projectMessages.deleteBody)}
    continueLabel={t(projectMessages.delete)}
    isLoading={deleteProject.isPending}
  />
{/if}
