<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
  import { jobFilesMessages as messages } from '@base/features/jobs/presentation/messages/job-files.messages.ts';
  import {
    declaresFiles,
    jobFilesRows,
  } from '@base/features/jobs/presentation/presenters/job-files.presenter.ts';
  import JobFilesRow from './JobFilesRow.svelte';

  interface Props {
    job: JobEntity;
  }

  let { job }: Props = $props();

  const titleId = $props.id();

  const files = $derived(declaresFiles(job) ? job.files : undefined);
  const rows = $derived(files?.mode === 'on' ? jobFilesRows(job, files) : []);
  /** Two rows with a warning can already scroll, and a row can have no button: the keyboard needs a stop. */
  const scrolls = $derived(rows.length > 1);
</script>

<!-- The files that the nodes keep. A job whose nodes declare none shows nothing. -->
{#if files}
  <section
    aria-labelledby={titleId}
    class="@container shrink-0 rounded-lg border border-border bg-card px-3 py-1.5"
  >
    <div class="flex flex-col @min-[640px]:flex-row @min-[640px]:gap-3">
      <h2
        id={titleId}
        class="flex h-5 shrink-0 items-center text-xs text-foreground @min-[640px]:h-9 @min-[640px]:w-16"
      >
        {t(messages.title)}
      </h2>
      {#if files.mode === 'on'}
        <!-- The cut row at the end shows that there is more. Lower on a short phone, for the log. -->
        <div
          class="relative -m-1 max-h-34 min-w-0 [@media(max-height:42.5rem)]:max-h-23 overflow-y-auto p-1 @min-[640px]:flex-1"
          {...scrolls && { role: 'group', tabindex: 0, 'aria-labelledby': titleId }}
        >
          <ul>
            {#each rows as row (row.node)}
              <JobFilesRow jobId={job.id} {row} />
            {/each}
          </ul>
        </div>
      {:else}
        <p class="flex min-h-9 items-center text-xs text-muted-foreground">
          {t(files.mode === 'off' ? messages.filesOff : messages.filesFork)}
        </p>
      {/if}
    </div>
  </section>
{/if}
