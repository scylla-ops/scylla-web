<script lang="ts">
  import { contextStore } from '@platform/context';
  import { createMutation, createQuery } from '@scylla/core-sdk';
  import {
    ConfirmOperationAlertDialog,
    ErrorState,
    ListSkeleton,
    PageFrame,
    PageHeader,
  } from '@scylla/ui';
  import { Skeleton } from '@scylla/ui/primitives';
  import { toRune } from '@scylla/ui/stores';
  import { t } from '@scylla/ui/i18n';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { ApiAccessCard } from '@shared/presentation/ui';
  import { personalTokenQueries } from '@base/features/user';
  import { workspaceMutations } from '@base/features/workspace/presentation/workspace.queries.ts';
  import { createWorkspaceOf } from '@base/features/workspace/presentation/workspace-of.state.svelte.ts';
  import { workspaceSettingsMessages as messages } from '@base/features/workspace/presentation/messages/workspace-settings.messages.ts';
  import TimeZoneCard from './TimeZoneCard.svelte';
  import WorkspaceTitleIcon from './WorkspaceTitleIcon.svelte';

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id ?? '');
  const name = $derived(context().workspace.name ?? '');

  // An instance admin can open the settings of a workspace of another user.
  const current = createWorkspaceOf(() => workspaceId || null);
  const tokens = createQuery(() => personalTokenQueries.mine());
  const update = createMutation(() => workspaceMutations.setPersonalTokens());
  const zone = createMutation(() => workspaceMutations.setTimeZone());

  let confirming = $state(false);

  const workspace = $derived(current.workspace);
  /** The switch of the server comes first: when it is off, this one is off and locked. */
  const lockedOff = $derived(tokens.data?.enabled === false);

  /** The switch of the server is not known: no switch of the workspace, which can show a false state. */
  const tokensFailure = $derived(titledLoadFailureOf(tokens, messages.tokensLoadError));

  const toggle = (next: boolean) => {
    if (next) update.mutate({ workspaceId, enabled: true });
    else confirming = true;
  };
</script>

{#snippet icon()}
  {#if workspace}
    <WorkspaceTitleIcon {workspace} />
  {:else if current.isPending && !current.failure}
    <Skeleton class="size-12 shrink-0 rounded-xl" />
  {/if}
{/snippet}

<PageFrame width="column">
  <PageHeader
    title={t(messages.title)}
    description={t(messages.description(name))}
    leading={icon}
  />

  <div class="flex flex-col gap-4">
    {#if current.failure}
      <ErrorState {...current.failure} />
    {:else if current.isPending || !workspace}
      <ListSkeleton rows={2} rowClass="h-32 w-full rounded-xl" />
    {:else}
      <TimeZoneCard
        {name}
        timeZone={workspace.timeZone}
        disabled={zone.isPending}
        onChange={timeZone => zone.mutate({ workspaceId, timeZone })}
      />
      {#if tokensFailure}
        <ErrorState size="compact" {...tokensFailure} />
      {:else}
        <ApiAccessCard
          title={t(messages.personalTokens(name))}
          description={t(messages.personalTokensBody(name))}
          enabled={workspace.personalTokensEnabled && !lockedOff}
          disabled={update.isPending || lockedOff}
          onToggle={toggle}
        />
        <p class="text-xs text-muted-foreground">
          {t(lockedOff ? messages.lockedHint : messages.hint)}
        </p>
      {/if}
    {/if}
  </div>
</PageFrame>

<ConfirmOperationAlertDialog
  open={confirming}
  onOpenChange={open => (confirming = open)}
  title={t(messages.confirmTitle(name))}
  description={t(messages.confirmBody(name))}
  continueLabel={t(messages.confirm)}
  isLoading={update.isPending}
  onContinue={() =>
    update.mutate({ workspaceId, enabled: false }, { onSuccess: () => (confirming = false) })}
/>
