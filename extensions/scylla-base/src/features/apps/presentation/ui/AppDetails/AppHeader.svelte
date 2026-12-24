<script lang="ts">
  import CopyIcon from '@lucide/svelte/icons/copy';
  import { PageHeader, swapIn, swapOut } from '@scylla/ui';
  import { Badge, Skeleton, Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { copyToClipboard } from '@scylla/ui/utils';
  import { IdentityAvatar } from '@shared/presentation/ui';
  import { formatDay } from '@shared/utils/date-utils.ts';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import { runnerPageMessages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';
  import { runnersListMessages } from '@base/features/apps/presentation/messages/runners-list.messages.ts';
  import { appPageMessages as messages } from '@base/features/apps/presentation/messages/app-page.messages.ts';
  import { runnerProfile } from '@base/features/apps/presentation/presenters/runner-icon.presenter.ts';
  import AppHeaderMenu from '../components/AppHeaderMenu.svelte';

  interface Props {
    /** Absent: the app loads, or it did not load. */
    app?: AppEntity;
    loading?: boolean;
    /** Absent: the user may not change the icon (`set_app_icon`). */
    onChangeIcon?: () => void;
    /** Absent: the user may not disable, enable or delete the app. */
    onDisable?: () => void;
    onEnable?: () => void;
    onDelete?: () => void;
  }

  let {
    app,
    loading = false,
    onChangeIcon,
    onDisable,
    onEnable,
    onDelete,
  }: Props = $props();

  const iconKey = $derived(JSON.stringify(app?.icon ?? null));
  const id = $derived(app?.id ?? '');
  const shortId = $derived(id.length > 12 ? `${id.slice(0, 6)}…${id.slice(-3)}` : id);
</script>

{#snippet avatar(app: AppEntity)}
  <!-- The icon that an admin chose; a new one fades in over the old one. -->
  <span class="grid shrink-0 place-items-center">
    {#key iconKey}
      <span class="col-start-1 row-start-1 flex" in:swapIn out:swapOut>
        <IdentityAvatar profile={runnerProfile(app)} kind="app" size={48} />
      </span>
    {/key}
  </span>
{/snippet}

<!-- A click on the icon changes it, for an admin, as on the page of a runner. -->
{#snippet leading()}
  {#if loading}
    <Skeleton class="size-12 rounded-xl" />
  {:else if app && onChangeIcon}
    <Tooltip>
      <TooltipTrigger
        aria-label={t(runnerPageMessages.changeIcon)}
        class="flex shrink-0 cursor-pointer items-center justify-center rounded-[25%] transition-opacity hover:opacity-80"
        onclick={onChangeIcon}
      >
        {@render avatar(app)}
      </TooltipTrigger>
      <TooltipContent side="top">{t(runnerPageMessages.changeIcon)}</TooltipContent>
    </Tooltip>
  {:else if app}
    {@render avatar(app)}
  {/if}
{/snippet}

{#snippet badges()}
  {#if app}
    <Badge variant="outline">{t(messages.appBadge)}</Badge>
    {#if app.disabledAt}
      <Badge variant="secondary">{t(runnersListMessages.disabled)}</Badge>
    {/if}
  {/if}
{/snippet}

{#snippet facts()}
  {#if app}
    <p class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <span class="flex items-center gap-1.5">
        {t(runnerPageMessages.id)}
        <span class="font-mono text-foreground" data-hint={app.id}>{shortId}</span>
        <button
          type="button"
          class="flex size-5 items-center justify-center rounded hover:bg-muted"
          aria-label={t(runnerPageMessages.copyId)}
          onclick={() => copyToClipboard(app.id, { copied: t(runnersListMessages.idCopied) })}
        >
          <CopyIcon class="size-3.5" aria-hidden="true" />
        </button>
      </span>
      <span aria-hidden="true">·</span>
      <span>{t(runnerPageMessages.createdOn(formatDay(app.createdAt)))}</span>
    </p>
  {/if}
{/snippet}

{#snippet menu()}
  {#if app}
    <AppHeaderMenu
      {app}
      deleteLabel={t(messages.deleteAppMenu)}
      {onChangeIcon}
      {onDisable}
      {onEnable}
      {onDelete}
    />
  {/if}
{/snippet}

<PageHeader
  {loading}
  title={app?.name ?? t(messages.appBadge)}
  {leading}
  {badges}
  meta={app && facts}
  pinned={menu}
/>
