<script lang="ts">
  import type { Snippet } from 'svelte';
  import { WidgetState, type WidgetSize, type WidgetStateAction } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { loadFailureMessages } from '@shared/presentation/messages/load-failure.messages.ts';
  import { widgetMessages } from '@base/features/dashboard/presentation/messages/widgets.messages.ts';

  interface Props {
    size: WidgetSize;
    locked?: boolean;
    /** The first load only: a refresh keeps the data on screen. */
    loading?: boolean;
    error?: boolean;
    /** The network is off and there is no data: the widget says so, with no retry. */
    offline?: boolean;
    onRetry?: () => void;
    retrySeconds?: number;
    permission?: string;
    empty?: boolean;
    /** `all-clear` is a good state, not an empty one. */
    emptyKind?: 'empty' | 'all-clear';
    emptyTitle?: string;
    emptyText?: string;
    /** Adds the first item, for a person who can. */
    emptyAction?: WidgetStateAction;
    children: Snippet;
  }

  let {
    size,
    locked = false,
    loading = false,
    error = false,
    offline = false,
    onRetry,
    retrySeconds,
    permission,
    empty = false,
    emptyKind = 'empty',
    emptyTitle,
    emptyText,
    emptyAction,
    children,
  }: Props = $props();
</script>

{#if locked}
  <WidgetState state="locked" {size} {permission} description={permission ? undefined : t(widgetMessages.locked)} />
{:else if offline}
  <WidgetState
    state="error"
    {size}
    title={t(loadFailureMessages.offline)}
    description={t(loadFailureMessages.offlineHint)}
  />
{:else if loading}
  <WidgetState state="loading" {size} />
{:else if error}
  <WidgetState
    state="error"
    {size}
    {retrySeconds}
    action={onRetry ? { label: t(widgetMessages.retry), onSelect: onRetry } : undefined}
  />
{:else if empty}
  <WidgetState
    state={emptyKind}
    {size}
    title={emptyTitle}
    description={emptyText}
    action={emptyAction}
  />
{:else}
  {@render children()}
{/if}
