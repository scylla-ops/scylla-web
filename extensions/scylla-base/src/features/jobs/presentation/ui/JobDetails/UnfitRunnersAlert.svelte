<script lang="ts">
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import type { MessageDescriptor } from '@lingui/core';
  import { t } from '@scylla/ui/i18n';
  import type { UnfitRunner } from '@base/features/jobs/domain/entities/job.entity.ts';
  import { jobGitMessages as messages } from '@base/features/jobs/presentation/messages/job-git.messages.ts';

  interface Props {
    /** What these runners cannot do for the job. */
    title: string;
    runners: UnfitRunner[];
    /** The link of a runner page. Absent: the user may not open it, and the name is plain text. */
    runnerHref?: (id: string) => string;
  }

  let { title, runners, runnerHref }: Props = $props();

  const FIX: Record<UnfitRunner['reason'], MessageDescriptor> = {
    'update-runner': messages.unfitUpdate,
    'install-git': messages.unfitInstallGit,
    unknown: messages.unfitUnknown,
  };
</script>

<!-- The job waits, and these runners are online: tell what each one needs. -->
<div
  role="status"
  class="flex items-center gap-2.5 rounded-md border border-warning/60 bg-warning/10 px-3.5 py-2.5"
>
  <TriangleAlertIcon class="size-4 shrink-0 text-warning" aria-hidden="true" />
  <div class="flex min-w-0 flex-col gap-1">
    <p class="text-sm font-medium text-foreground">{title}</p>
    <ul class="flex flex-col gap-0.5">
      {#each runners as runner (runner.id)}
        <li class="flex flex-wrap items-center gap-x-2 text-xs text-foreground">
          {#if runnerHref}
            <a class="font-mono hover:underline" href={runnerHref(runner.id)}>{runner.name}</a>
          {:else}
            <span class="font-mono">{runner.name}</span>
          {/if}
          {#if runner.version}
            <span class="font-mono text-muted-foreground">{runner.version}</span>
          {/if}
          <span class="text-muted-foreground">·</span>
          <span>{t(FIX[runner.reason])}</span>
        </li>
      {/each}
    </ul>
  </div>
</div>
