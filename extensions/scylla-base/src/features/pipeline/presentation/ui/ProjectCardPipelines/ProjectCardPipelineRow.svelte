<script lang="ts">
  import PlayIcon from '@lucide/svelte/icons/play';
  import { scyllaHref } from '@platform/context';
  import { IconButton, StatusShape } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import {
    formatCoarseDuration,
    formatUpcomingTime,
    getRelativeTime,
  } from '@shared/utils/date-utils.ts';
  import { cancelReasonOf } from '@shared/presentation/presenters/job-run.presenter.ts';
  import { getStatusConfig } from '@shared/utils/status-config.ts';
  import type { CardPipelineRow } from '../../presenters/project-card.presenter.ts';
  import { projectCardMessages } from '../../messages/project-card.messages.ts';
  import { pipelineMessages } from '../../messages/pipeline.messages.ts';
  import { runMessages } from '../../messages/run.messages.ts';

  interface Props {
    row: CardPipelineRow;
    projectId: string;
    now: number;
    /** Absent: the reader may not run the pipeline. */
    onRun?: () => void;
    running: boolean;
    onOpen: () => void;
  }

  let { row, projectId, now, onRun, running, onOpen }: Props = $props();

  let name = $state<HTMLElement | null>(null);
  let nameCut = $state(false);

  /** The link covers its text, thus the link shows the whole name. */
  const measureName = () => {
    nameCut = !!name && name.scrollWidth > name.clientWidth;
  };

  /** Why the server cancelled the last job: the label and the time tell it. */
  const reason = $derived(cancelReasonOf(row.cancelReason));
  const statusLabel = $derived.by(() => {
    const status = t(row.status ? getStatusConfig(row.status).label : pipelineMessages.noRunYet);
    return reason ? `${status} · ${t(reason.text)}` : status;
  });

  const time = $derived.by(() => {
    switch (row.time?.kind) {
      case 'live':
        return t(
          projectCardMessages.runningFor(
            formatCoarseDuration((now - Date.parse(row.time.since)) / 1000),
          ),
        );
      case 'next':
        return t(projectCardMessages.nextAt(formatUpcomingTime(row.time.at, now)));
      case 'last':
        return reason
          ? `${t(reason.tag)} · ${getRelativeTime(row.time.at, now)}`
          : getRelativeTime(row.time.at, now);
      default:
        return '';
    }
  });
</script>

<!-- The whole row opens the jobs of the pipeline; its button runs the pipeline. -->
<div
  class="relative flex h-9 items-center gap-2 rounded-md pr-1 pl-2 transition-colors hover:bg-muted max-md:h-11"
  data-part="project-pipeline"
  data-pipeline-id={row.id}
>
  <StatusShape state={row.state} label={statusLabel} size={20} />
  <!-- The row shows the focus ring: the scroll margin holds the row above and below its link. -->
  <Tooltip>
    <TooltipTrigger onpointerenter={measureName} onfocus={measureName}>
      {#snippet child({ props })}
        <a
          {...props}
          href={scyllaHref.jobs(projectId, row.id)}
          onclick={onOpen}
          aria-label={t(projectCardMessages.openJobs(row.name))}
          class="flex min-w-0 flex-1 scroll-my-3 items-center gap-1.5 rounded-md outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring max-md:scroll-my-4"
        >
          <span bind:this={name} class="min-w-0 truncate text-sm font-medium text-foreground">
            {row.name}
          </span>
          {#if row.branch}
            <!-- The branch cuts first. -->
            <span class="min-w-0 shrink-99 truncate font-mono text-xs text-muted-foreground" data-hint={row.branch}>
              {row.branch}
            </span>
          {/if}
        </a>
      {/snippet}
    </TooltipTrigger>
    {#if nameCut}<TooltipContent class="wrap-anywhere">{row.name}</TooltipContent>{/if}
  </Tooltip>
  {#if time}
    <span class="shrink-0 text-xs whitespace-nowrap text-muted-foreground">{time}</span>
  {/if}
  {#if onRun}
    <IconButton
      icon={PlayIcon}
      tooltip={t(runMessages.titleUnnamed)}
      busy={running}
      onclick={event => {
        event.stopPropagation();
        onRun();
      }}
      class="relative size-8 shrink-0 max-md:size-11"
      iconClass="size-4"
    />
  {/if}
</div>
