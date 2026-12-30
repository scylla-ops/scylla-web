<script lang="ts">
  import ArrowDownToLineIcon from '@lucide/svelte/icons/arrow-down-to-line';
  import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
  import ChevronUpIcon from '@lucide/svelte/icons/chevron-up';
  import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
  import CopyIcon from '@lucide/svelte/icons/copy';
  import DownloadIcon from '@lucide/svelte/icons/download';
  import Maximize2Icon from '@lucide/svelte/icons/maximize-2';
  import Minimize2Icon from '@lucide/svelte/icons/minimize-2';
  import WrapTextIcon from '@lucide/svelte/icons/wrap-text';
  import type { Attachment } from 'svelte/attachments';
  import {
    Badge,
    buttonVariants,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { jobLogMessages as messages } from '@base/features/jobs/presentation/messages/job-log.messages.ts';
  import type { LogDisplay } from '../log-display-settings.state.svelte.ts';
  import type { JobLogViewerState } from './job-log-viewer.state.svelte.ts';
  import LogSearch from './LogSearch.svelte';
  import LogSettingsPopover from './LogSettingsPopover.svelte';
  import ToolbarButton from './ToolbarButton.svelte';

  interface Props {
    viewer: JobLogViewerState;
    display: LogDisplay;
    /** Unset: the side panel shows it. */
    title?: string;
    /** The job runs: new lines can come. */
    isLive: boolean;
    searchField: Attachment<HTMLInputElement>;
    fullscreen: boolean;
    onToggleFullscreen: () => void;
    onDownload: (raw: boolean) => void;
  }

  let {
    viewer,
    display,
    title,
    isLive,
    searchField,
    fullscreen,
    onToggleFullscreen,
    onDownload,
  }: Props = $props();

  const errorCount = $derived(viewer.errors.items.length);
</script>

<!-- The title of the log, its search, its errors, then the actions of the viewer. -->
<div class="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border bg-card px-3 py-1.5">
  {#if title}
    <h2 class="min-w-0 max-w-48 truncate text-sm text-foreground">{title}</h2>
  {/if}

  <LogSearch {viewer} field={searchField} />

  {#if errorCount > 0}
    <div class="flex items-center gap-0.5" role="group" aria-label={t(messages.errors)}>
      <Badge variant="secondary" size="md" role="status" class="tabular-nums [&>svg]:text-destructive">
        <CircleAlertIcon aria-hidden="true" />
        {viewer.errors.index < 0
          ? t(messages.errorCount(errorCount))
          : t(messages.errorOf(viewer.errors.index + 1, errorCount))}
      </Badge>
      <ToolbarButton
        icon={ChevronUpIcon}
        label={t(messages.previousError)}
        shortcut="Shift+E"
        onclick={viewer.previousError}
      />
      <ToolbarButton
        icon={ChevronDownIcon}
        label={t(messages.nextError)}
        shortcut="E"
        onclick={viewer.nextError}
      />
      <ToolbarButton icon={CopyIcon} label={t(messages.copyErrors)} onclick={viewer.copyErrors} />
    </div>
  {/if}

  <div class="ml-auto flex items-center gap-0.5">
    {#if isLive}
      <ToolbarButton
        icon={ArrowDownToLineIcon}
        label={t(messages.follow)}
        pressed={viewer.isFollowing}
        onclick={viewer.toggleFollow}
      />
    {:else}
      <!-- A finished job has no new line: an action, not a toggle. -->
      <ToolbarButton icon={ArrowDownToLineIcon} label={t(messages.goToEnd)} onclick={viewer.follow} />
    {/if}
    <ToolbarButton
      icon={WrapTextIcon}
      label={t(messages.wrap)}
      pressed={display.current.wrap}
      onclick={() => display.set({ wrap: !display.current.wrap })}
    />
    <LogSettingsPopover {display} />
    <DropdownMenu>
      <DropdownMenuTrigger
        class={cn(
          buttonVariants({ variant: 'ghost', size: 'icon' }),
          'size-8 shrink-0 text-muted-foreground hover:text-foreground',
        )}
      >
        <DownloadIcon class="size-4" aria-hidden="true" />
        <span class="sr-only">{t(messages.download)}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" class="w-56">
        <DropdownMenuItem onSelect={() => onDownload(false)}>
          {t(messages.downloadPlain)}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onDownload(true)}>
          {t(messages.downloadRaw)}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <ToolbarButton
      icon={fullscreen ? Minimize2Icon : Maximize2Icon}
      label={t(fullscreen ? messages.exitFullScreen : messages.fullScreen)}
      shortcut={fullscreen ? 'Esc' : 'F'}
      onclick={onToggleFullscreen}
    />
  </div>
</div>
