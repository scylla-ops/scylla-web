<script lang="ts">
  import { ChartDot, ChartSegment } from '@scylla/ui';
  import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { JobRunMark } from '@shared/presentation/ui';
  import { pipelinesMessages as messages } from '@base/features/dashboard/presentation/messages/pipelines.messages.ts';
  import type { PipelineRow } from '@base/features/dashboard/presentation/presenters/widget-rows.presenter.ts';
  import { PIPELINE_RUNS } from '../dashboard-widgets.state.svelte.ts';
  import { linkMessages } from '@base/features/dashboard/presentation/messages/links.messages.ts';
  import { jobMarkLink, pipelineJobsLink } from '../widget-navigation.ts';
  import WidgetLink from '../parts/WidgetLink.svelte';

  interface Props {
    rows: readonly PipelineRow[];
  }

  let { rows }: Props = $props();

  const dotTone = (row: PipelineRow) => (row.tone === 'running' ? 'warning' : row.tone);
</script>

<!-- A narrow widget leaves out the runs, then the median: the page of the jobs has the two. -->
<div class="@container">
  <Table density="compact" data-part="pipelines-table" class="table-fixed text-xs">
    <TableHeader>
      <TableRow>
        <TableHead class="w-4 pb-1.5"><span class="sr-only">{t(messages.green)}</span></TableHead>
        <TableHead class="pb-1.5">{t(messages.pipeline)}</TableHead>
        <TableHead class="w-[146px] pb-1.5 @max-md:hidden">{t(messages.lastRuns(PIPELINE_RUNS))}</TableHead>
        <TableHead class="w-14 pb-1.5 text-right">{t(messages.success)}</TableHead>
        <TableHead class="w-[60px] pb-1.5 text-right @max-sm:hidden">{t(messages.median)}</TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      {#each rows as row (row.id)}
        <TableRow class="h-[26px]">
          <TableCell><ChartDot tone={dotTone(row)} /></TableCell>
          <TableCell class="pr-2">
            <WidgetLink link={pipelineJobsLink(row)} data-hint={t(linkMessages.openJobs)} class="flex w-full min-w-0 items-baseline gap-1.5">
              <span class="truncate text-sm font-medium">{row.name}</span>
              <span class="truncate text-muted-foreground">{row.projectName} · {row.trigger}</span>
            </WidgetLink>
          </TableCell>
          <TableCell class="@max-md:hidden">
            <span class="flex h-3 gap-0.5" role="group" aria-label={t(messages.lastRuns(PIPELINE_RUNS))}>
              {#each row.runs as mark (mark.jobId)}
                <JobRunMark run={mark.run} duration={mark.seconds} class="h-full w-[5px] rounded-[1px]" {...jobMarkLink(mark)}>
                  <ChartSegment tone={mark.tone} class="size-full rounded-[1px]" />
                </JobRunMark>
              {/each}
            </span>
          </TableCell>
          <TableCell class="text-right font-medium tabular-nums">{row.rate}</TableCell>
          <TableCell class="text-right text-muted-foreground tabular-nums @max-sm:hidden">{row.median}</TableCell>
        </TableRow>
      {/each}
    </TableBody>
  </Table>
</div>
