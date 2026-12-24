<script lang="ts">
  import GitBranchIcon from '@lucide/svelte/icons/git-branch';
  import { can, Permission } from '@platform/authz';
  import { createQuery } from '@scylla/core-sdk';
  import { Skeleton, Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { projectMessages } from '../../messages/project.messages.ts';
  import { projectQueries } from '../../project.queries.ts';
  import ProjectIcon from '../ProjectIcon/ProjectIcon.svelte';
  import ProjectIconDialog from '../ProjectIconDialog/ProjectIconDialog.svelte';

  interface Props {
    /** The two parts of the header of a page of the project: the icon, or the line under the title. */
    part: 'icon' | 'name';
    projectId: string;
    /** The repository that the project is linked to, e.g. `acme/api`. */
    repository?: string;
  }

  let { part, projectId, repository }: Props = $props();

  const project = createQuery(() => projectQueries.byId(projectId));
  const canChange = $derived(can(Permission.UPDATE_PROJECT, { projectId }));
  let dialogOpen = $state(false);
</script>

{#if part === 'name'}
  <!-- Not a heading: the title of the page is the one of its list. -->
  <p data-slot="project-title" class="flex min-w-0 flex-wrap items-center gap-x-1.5">
    {#if project.data}
      <span class="min-w-0 truncate font-medium text-foreground" data-hint={project.data.name}>
        {project.data.name}
      </span>
      {#if repository}
        <span aria-hidden="true">·</span>
        <GitBranchIcon class="size-3.5 shrink-0" aria-hidden="true" />
        <span class="min-w-0 truncate" data-hint={repository}>{repository}</span>
      {/if}
    {:else if project.isPending}
      <span class="flex h-5 items-center"><Skeleton class="h-4 w-40" /></span>
    {/if}
  </p>
{:else if project.data}
  {@const current = project.data}
  {#if canChange}
    <!-- A click on the icon changes it. -->
    <Tooltip>
      <TooltipTrigger
        aria-label={t(projectMessages.changeIcon)}
        class="flex shrink-0 cursor-pointer items-center justify-center rounded-xl transition-opacity hover:opacity-80"
        onclick={() => (dialogOpen = true)}
      >
        <ProjectIcon icon={current.icon} size={48} />
      </TooltipTrigger>
      <TooltipContent side="top">{t(projectMessages.changeIcon)}</TooltipContent>
    </Tooltip>
    <ProjectIconDialog
      open={dialogOpen}
      onOpenChange={open => (dialogOpen = open)}
      project={current}
      subtitle={repository}
    />
  {:else}
    <ProjectIcon icon={current.icon} size={48} />
  {/if}
{:else if project.isPending}
  <Skeleton class="size-12 shrink-0 rounded-xl" />
{/if}
