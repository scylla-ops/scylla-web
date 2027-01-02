<script lang="ts">
  import {
    ChartSlot,
    enter,
    exit,
    fold,
    MORPH_BOX_CLASS,
    morphHeight,
    unfold,
  } from '@scylla/ui';
  import { Card, CardContent, CardHeader, CardTitle } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { getRelativeTime } from '@shared/utils/date-utils.ts';
  import type { AppEntity, AppJob } from '@base/features/apps/domain/entities/app.entity.ts';
  import { runnersListMessages } from '@base/features/apps/presentation/messages/runners-list.messages.ts';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import RunnerJobRow from '../RunnerJobRow.svelte';

  interface Props {
    runner: AppEntity;
    /** The newest jobs: the running ones show here. `undefined` with no list: only their count shows. */
    jobs: AppJob[] | undefined;
    projectName: (id: string) => string;
  }

  let { runner, jobs, projectName }: Props = $props();

  /** More slots would not fit on a phone. */
  const MAX_SLOTS = 16;

  const capacity = $derived(runner.capacity);
  /** After a change to a lower number: no running job stops. */
  const over = $derived(capacity > 0 && runner.runningJobs > capacity);
  const shown = $derived(over && runner.connected ? runner.runningJobs : capacity);
  const slots = $derived(Array.from({ length: Math.min(shown, MAX_SLOTS) }, (_, i) => i));
  const running = $derived((jobs ?? []).filter(job => job.status === 'running'));
  const slotState = (slot: number) =>
    !runner.connected ? 'offline' : slot < runner.runningJobs ? 'busy' : 'free';
</script>

<!-- What the runner does now: its slots, the jobs that run, and its last contact. -->
<Card class="gap-4">
  <CardHeader class="flex flex-row items-center justify-between gap-3">
    <CardTitle><h2>{t(messages.now)}</h2></CardTitle>
    {#if runner.lastSeenAt}
      <span class="text-xs text-muted-foreground">
        {t(messages.lastContact(getRelativeTime(runner.lastSeenAt)))}
      </span>
    {/if}
  </CardHeader>
  <CardContent class="flex flex-col gap-3">
    {#if capacity > 0}
      <div class="flex flex-wrap items-center gap-3">
        <span class="flex flex-wrap items-center gap-1" aria-hidden="true">
          {#each slots as slot (slot)}
            <ChartSlot
              state={slotState(slot)}
              class={slot >= capacity ? 'bg-primary/40' : undefined}
            />
          {/each}
        </span>
        <span class="text-sm">
          {t(
            over
              ? messages.aboveLimit(runner.runningJobs, capacity)
              : messages.slotsBusy(runner.runningJobs, capacity),
          )}
        </span>
      </div>
      {#if over && runner.connected && !runner.disabledAt}
        <p class="text-xs text-muted-foreground" in:unfold out:fold>
          {t(messages.aboveLimitHint(capacity))}
        </p>
      {/if}
    {/if}
    <div class={MORPH_BOX_CLASS} {@attach morphHeight}>
      {#if running.length > 0}
        <ul class="flex flex-col gap-1" in:enter out:exit>
          {#each running as job (job.id)}
            <RunnerJobRow {job} projectName={projectName(job.projectId)} />
          {/each}
        </ul>
      {:else}
        <p class="text-sm text-muted-foreground" in:enter out:exit>
          {#if runner.runningJobs > 0}
            {t(runnersListMessages.jobsRunning(runner.runningJobs))}
          {:else}
            {t(runner.connected ? messages.waitingForJob : messages.noJobNow)}
          {/if}
        </p>
      {/if}
    </div>
  </CardContent>
</Card>
