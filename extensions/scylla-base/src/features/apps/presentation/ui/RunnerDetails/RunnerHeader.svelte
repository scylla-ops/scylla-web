<script lang="ts">
  import CopyIcon from '@lucide/svelte/icons/copy';
  import { PageHeader, swapIn, swapOut } from '@scylla/ui';
  import { Skeleton, Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { copyToClipboard } from '@scylla/ui/utils';
  import { IdentityAvatar } from '@shared/presentation/ui';
  import { formatDay } from '@shared/utils/date-utils.ts';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import { runnerProfile } from '@base/features/apps/presentation/presenters/runner-icon.presenter.ts';
  import RunnerCompatibilityBadge from '../components/RunnerCompatibilityBadge/RunnerCompatibilityBadge.svelte';
  import RunnerStatusPill from '../components/RunnerStatusPill/RunnerStatusPill.svelte';
  import AppHeaderMenu from '../components/AppHeaderMenu.svelte';
  import { runnerPageMessages as messages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import { runnersListMessages } from '@base/features/apps/presentation/messages/runners-list.messages.ts';

  interface Props {
    /** Absent: the runner loads, or it did not load. */
    runner?: AppEntity;
    loading?: boolean;
    /** Each key is revoked. */
    noActiveKey?: boolean;
    /** Absent: the user may not change the icon (`set_app_icon`). */
    onChangeIcon?: () => void;
    /** Absent: the user may not make a join code. */
    onConnect?: () => void;
    /** Absent: the user may not disable, enable or delete the runner. */
    onDisable?: () => void;
    onEnable?: () => void;
    onDelete?: () => void;
  }

  let {
    runner,
    loading = false,
    noActiveKey = false,
    onChangeIcon,
    onConnect,
    onDisable,
    onEnable,
    onDelete,
  }: Props = $props();

  const iconKey = $derived(JSON.stringify(runner?.icon ?? null));
  const id = $derived(runner?.id ?? '');
  const shortId = $derived(id.length > 12 ? `${id.slice(0, 6)}…${id.slice(-3)}` : id);
</script>

{#snippet avatar(runner: AppEntity)}
  <!-- A new icon fades in over the old one, as on the page of an app. -->
  <span class="grid shrink-0 place-items-center">
    {#key iconKey}
      <span class="col-start-1 row-start-1 flex" in:swapIn out:swapOut>
        <IdentityAvatar
          profile={runnerProfile(runner)}
          kind="runner"
          online={runner.connected}
          size={48}
        />
      </span>
    {/key}
  </span>
{/snippet}

{#snippet leading()}
  {#if loading}
    <Skeleton class="size-12 rounded-xl" />
  {:else if runner && onChangeIcon}
    <Tooltip>
      <TooltipTrigger
        aria-label={t(messages.changeIcon)}
        class="flex shrink-0 cursor-pointer items-center justify-center rounded-[25%] transition-opacity hover:opacity-80"
        onclick={onChangeIcon}
      >
        {@render avatar(runner)}
      </TooltipTrigger>
      <TooltipContent side="top">{t(messages.changeIcon)}</TooltipContent>
    </Tooltip>
  {:else if runner}
    {@render avatar(runner)}
  {/if}
{/snippet}

{#snippet badges()}
  {#if runner}
    <span class="flex items-center gap-2" data-tour="runner-status" data-online={runner.connected}>
      <RunnerStatusPill {runner} {noActiveKey} />
      <RunnerCompatibilityBadge {runner} />
    </span>
  {/if}
{/snippet}

{#snippet facts()}
  {#if runner}
    <p class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <span class="flex items-center gap-1.5">
        {t(messages.id)}
        <span class="font-mono text-foreground" data-hint={runner.id}>{shortId}</span>
        <button
          type="button"
          class="flex size-5 items-center justify-center rounded hover:bg-muted"
          aria-label={t(messages.copyId)}
          onclick={() => copyToClipboard(runner.id, { copied: t(runnersListMessages.idCopied) })}
        >
          <CopyIcon class="size-3.5" aria-hidden="true" />
        </button>
      </span>
      <span aria-hidden="true">·</span>
      <span>{t(messages.createdOn(formatDay(runner.createdAt)))}</span>
    </p>
  {/if}
{/snippet}

{#snippet menu()}
  {#if runner}
    <AppHeaderMenu
      app={runner}
      deleteLabel={t(messages.deleteRunnerMenu)}
      {onChangeIcon}
      {onConnect}
      {onDisable}
      {onEnable}
      {onDelete}
    />
  {/if}
{/snippet}

<PageHeader
  {loading}
  title={runner?.name ?? t(runnersListMessages.runner)}
  {leading}
  {badges}
  meta={runner && facts}
  pinned={menu}
/>
