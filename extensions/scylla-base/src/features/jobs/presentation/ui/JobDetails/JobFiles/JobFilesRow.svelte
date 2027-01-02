<script lang="ts">
  import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
  import DownloadIcon from '@lucide/svelte/icons/download';
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import { createMutation } from '@scylla/core-sdk';
  import { unfold } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { jobMutations } from '@base/features/jobs/presentation/jobs.queries.ts';
  import { jobFilesMessages as messages } from '@base/features/jobs/presentation/messages/job-files.messages.ts';
  import type { JobFilesRow } from '@base/features/jobs/presentation/presenters/job-files.presenter.ts';

  interface Props {
    jobId: string;
    row: JobFilesRow;
  }

  let { jobId, row }: Props = $props();

  const download = createMutation(() => jobMutations.downloadFiles(jobId));
</script>

<!-- The files of a node. In a narrow box, the facts are under the name. -->
<li
  class="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] gap-x-3 py-1.5 @min-[640px]:min-h-9 @min-[640px]:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] @min-[640px]:py-0"
>
  <div class="flex h-5 min-w-0 items-center @min-[640px]:h-9">
    <span class="truncate text-sm font-medium" data-hint={row.node}>{row.node}</span>
  </div>
  <div class="col-start-1 flex min-w-0 flex-col text-xs @min-[640px]:col-start-2">
    <div
      class="flex min-h-4 flex-wrap items-center gap-x-1.5 text-muted-foreground @min-[640px]:min-h-9 @min-[640px]:gap-x-3"
    >
      {#if row.size}
        <span class="tabular-nums @min-[640px]:min-w-16">{row.size}</span>
        {#if row.text}
          <span class="@min-[640px]:hidden" aria-hidden="true">·</span>
        {/if}
      {/if}
      {#if row.refused}
        <span class="flex min-w-0 items-start gap-1.5 text-foreground">
          <CircleAlertIcon class="mt-px size-3.5 shrink-0 text-destructive" aria-hidden="true" />
          {row.text}
        </span>
      {:else if row.text}
        <span data-hint={row.hint}>{row.text}</span>
      {/if}
    </div>
    {#if row.missing}
      <p
        in:unfold
        class="flex items-start gap-1.5 pt-1 text-foreground @min-[640px]:pt-0 @min-[640px]:pb-2"
      >
        <TriangleAlertIcon class="mt-px size-3.5 shrink-0 text-warning" aria-hidden="true" />
        <span class="min-w-0 wrap-anywhere">{row.missing}</span>
      </p>
    {/if}
  </div>
  {#if row.size}
    <Button
      variant="outline"
      size="sm"
      class="col-start-2 row-span-2 row-start-1 size-8 px-0 has-[>svg]:px-0 @min-[640px]:col-start-3 @min-[640px]:row-span-1 @min-[640px]:my-1 @min-[640px]:h-7 @min-[640px]:w-auto @min-[640px]:px-2.5 @min-[640px]:has-[>svg]:px-2"
      aria-label={t(messages.downloadOf(row.node))}
      data-hint={t(messages.download)}
      pending={download.isPending}
      onclick={() => download.mutate(row.node)}
    >
      <DownloadIcon aria-hidden="true" />
      <!-- `truncate`: the hint shows only where the label is cut, so in a narrow box. -->
      <span class="truncate @max-[640px]:sr-only">{t(messages.download)}</span>
    </Button>
  {/if}
</li>
