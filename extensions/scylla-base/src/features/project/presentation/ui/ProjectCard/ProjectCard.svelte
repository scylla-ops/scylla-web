<script lang="ts">
  import { scyllaHref, scyllaNavigate } from '@platform/context';
  import { WidgetZone } from '@scylla/core-sdk';
  import { Card, CardTitle } from '@scylla/ui/primitives';
  import { createSelection } from '@scylla/ui/state';
  import { cn } from '@scylla/ui/utils';
  import { t } from '@scylla/ui/i18n';
  import type { ProjectEntity } from '@base/features/project/domain/entities/project.entity.ts';
  import { projectMessages } from '@base/features/project/presentation/messages/project.messages.ts';
  import { projectPoints, type ProjectCardContext } from '../../project.points.ts';
  import type { SectionKey } from '../../presenters/project-sections.presenter.ts';
  import ProjectIcon from '../ProjectIcon/ProjectIcon.svelte';
  import ProjectCardControls from './ProjectCardControls.svelte';

  interface Props {
    project: ProjectEntity;
    /** The projects of the cards that came with this one: see `ProjectCardContext`. */
    batch?: readonly string[];
    /** The section of the page that shows the card: « Move up » and « Move down » use it. */
    section?: SectionKey;
    /** The reorder mode: the whole card is the handle, and a click does not open it. */
    reordering?: boolean;
  }

  let { project, batch, section, reordering = false }: Props = $props();

  const selection = createSelection('projects');
  const isSelected = $derived(selection.selectedIds.includes(project.id));

  const context: ProjectCardContext = $derived({
    workspaceId: project.workspaceId,
    projectId: project.id,
    projectName: project.name,
    batch: batch ?? [project.id],
    density: 'comfortable',
  });

  /** A link or a button of a part of the card does its own action: the card does not open. */
  const open = (event: MouseEvent) => {
    if (reordering || (event.target as Element | null)?.closest('a, button')) return;
    scyllaNavigate.goToProject(project.id, project.name);
  };

  /** The name is the link of the card: the keyboard reaches it (RGAA 7.3), a middle click opens a tab. */
  const openFromLink = (event: MouseEvent) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!reordering) scyllaNavigate.goToProject(project.id, project.name);
  };
</script>

<Card
  data-tour="project-card"
  data-project-id={project.id}
  data-density="comfortable"
  onclick={open}
  class={cn(
    'group flex h-full flex-col justify-between gap-4 p-5 transition-all duration-200 hover:border-primary/50 hover:shadow-lg data-[context-menu=open]:border-primary/50',
    !reordering && 'cursor-pointer active:scale-[0.98]',
    isSelected && !reordering && 'border-primary ring-2 ring-primary',
  )}
>
  <div class="flex flex-col gap-4">
    <div class="flex items-center gap-3">
      <ProjectIcon icon={project.icon} size={36} />
      <div class="flex min-w-0 flex-1 flex-col gap-0.5">
        <CardTitle class="min-w-0 truncate text-base" data-hint={project.name}>
          <a
            href={scyllaHref.project(project.id)}
            class="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            tabindex={reordering ? -1 : undefined}
            onclick={openFromLink}
          >
            {project.name}
          </a>
        </CardTitle>
        <!-- Under the name: in a narrow card the badge would take its whole room. -->
        <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <WidgetZone point={projectPoints.cardBadge} {context} />
          <WidgetZone point={projectPoints.cardSubtitle} {context} />
        </div>
      </div>
      <ProjectCardControls {project} {section} {reordering} />
    </div>

    <p class="line-clamp-2 text-sm text-muted-foreground">
      {#if project.description}
        {project.description}
      {:else}
        <span class="italic">{t(projectMessages.noDescription)}</span>
      {/if}
    </p>

    <WidgetZone point={projectPoints.cardBody} {context} />
  </div>

  <WidgetZone point={projectPoints.cardFooter} {context} />
</Card>
