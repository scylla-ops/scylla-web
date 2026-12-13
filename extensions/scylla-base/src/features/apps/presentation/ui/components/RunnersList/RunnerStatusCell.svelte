<script lang="ts">
  import { t } from '@scylla/ui/i18n';
  import { formatDay, getRelativeTime } from '@shared/utils/date-utils.ts';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import { runnerStatusOf } from '@base/features/apps/domain/structs/runner-list.struct.ts';
  import RunnerCompatibilityBadge from '../RunnerCompatibilityBadge/RunnerCompatibilityBadge.svelte';
  import RunnerStatusPill from '../RunnerStatusPill/RunnerStatusPill.svelte';
  import { runnersListMessages as messages } from '@base/features/apps/presentation/messages/runners-list.messages.ts';

  interface Props {
    runner: AppEntity;
    /** Absent: the user may not make a join code. */
    onFinishSetup?: () => void;
  }

  let { runner, onFinishSetup }: Props = $props();

  const status = $derived(runnerStatusOf(runner));
</script>

<div class="flex flex-col items-start gap-1">
  <span class="flex flex-wrap items-center gap-2">
    <RunnerStatusPill {runner} />
    <RunnerCompatibilityBadge {runner} />
  </span>
  <span class="text-xs text-muted-foreground">
    {#if status === 'running' || status === 'online'}
      {t(messages.connected)}
    {:else if status === 'offline'}
      {t(messages.lastSeen(getRelativeTime(runner.lastSeenAt)))}
    {:else if status === 'disabled'}
      {t(messages.disabledSince(formatDay(runner.disabledAt)))}
    {:else if onFinishSetup}
      <button type="button" class="text-primary hover:underline" onclick={onFinishSetup}>
        {t(messages.finishSetup)}
      </button>
    {/if}
  </span>
</div>
