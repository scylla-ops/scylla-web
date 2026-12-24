<script lang="ts">
  import type { Snippet } from 'svelte';
  import FolderIcon from '@lucide/svelte/icons/folder';
  import { t } from '@scylla/ui/i18n';
  import { getRelativeTime, NO_VALUE } from '@shared/utils/date-utils.ts';
  import { RunnerLabels, IdentityAvatar } from '@shared/presentation/ui';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import { runnerStatusOf } from '@base/features/apps/domain/structs/runner-list.struct.ts';
  import { runnerProfile } from '@base/features/apps/presentation/presenters/runner-icon.presenter.ts';
  import RunnerCompatibilityBadge from '../RunnerCompatibilityBadge/RunnerCompatibilityBadge.svelte';
  import RunnerStatusPill from '../RunnerStatusPill/RunnerStatusPill.svelte';
  import Sparkline from '../Sparkline/Sparkline.svelte';
  import { runnersListMessages as messages } from '@base/features/apps/presentation/messages/runners-list.messages.ts';

  interface Props {
    runner: AppEntity;
    /** Empty: the user may not read the access. */
    access: string;
    /** The jobs of each day. Empty with no job. */
    jobs: readonly number[];
    total: number;
    /** The tooltip of the dash with no job. Absent while the page does not know. */
    noJobReason?: string;
    onOpen: () => void;
    /** Absent: the user may not make a join code. */
    onFinishSetup?: () => void;
    /** The menu of the row of this runner in the table. */
    actions: Snippet<[AppEntity]>;
  }

  let { runner, access, jobs, total, noJobReason, onOpen, onFinishSetup, actions }: Props = $props();

  const status = $derived(runnerStatusOf(runner));
  const place = $derived(
    status === 'offline' && runner.lastSeenAt
      ? t(messages.lastSeen(getRelativeTime(runner.lastSeenAt)))
      : (runner.host?.hostname ?? ''),
  );
</script>

<article
  data-context-menu-target
  class="flex flex-col gap-2 rounded-xl border p-4 text-sm data-[context-menu=open]:bg-muted/40"
>
  <div class="flex items-center justify-between gap-2">
    <button
      type="button"
      class="flex min-w-0 items-center gap-2 text-left font-mono font-medium"
      onclick={onOpen}
    >
      <IdentityAvatar profile={runnerProfile(runner)} kind="runner" size={24} />
      <span class="truncate hover:underline" data-hint={runner.name}>{runner.name}</span>
    </button>
    {@render actions(runner)}
  </div>
  <!-- Not in the top line: with the status and the menu there, the name has no room left. -->
  <span class="flex flex-wrap items-center gap-2">
    <RunnerStatusPill {runner} />
    <RunnerCompatibilityBadge {runner} />
  </span>
  {#if status === 'never' && onFinishSetup}
    <button
      type="button"
      class="self-start text-xs text-primary hover:underline"
      onclick={onFinishSetup}
    >
      {t(messages.finishSetup)}
    </button>
  {:else if place}
    <span class="text-xs text-muted-foreground">{place}</span>
  {/if}
  {#if runner.labels.length || runner.automaticLabels.length}
    <RunnerLabels
      labels={runner.labels}
      automatic={runner.automaticLabels}
      label={t(messages.columnLabels)}
    />
  {/if}
  <div class="flex items-center justify-between gap-3">
    <span class="flex min-w-0 items-center gap-2 text-xs">
      {#if access}
        <FolderIcon class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span class="truncate">{access}</span>
      {/if}
    </span>
    {#if total > 0}
      <span class="flex shrink-0 items-center gap-2">
        <Sparkline values={jobs} label={t(messages.jobsTotal(total))} />
        <span class="font-mono text-xs tabular-nums">{total}</span>
      </span>
    {:else}
      <span class="text-muted-foreground" data-hint={noJobReason}>
        <span aria-hidden="true">{NO_VALUE}</span><span class="sr-only">{noJobReason}</span>
      </span>
    {/if}
  </div>
</article>
