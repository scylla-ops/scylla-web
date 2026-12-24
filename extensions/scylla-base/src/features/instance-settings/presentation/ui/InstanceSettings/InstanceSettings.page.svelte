<script lang="ts">
  import { can, Permission } from '@platform/authz';
  import { createMutation, createQuery, isRetrying } from '@scylla/core-sdk';
  import {
    ConfirmOperationAlertDialog,
    ErrorState,
    ListSkeleton,
    PageFrame,
    PageHeader,
  } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { ApiAccessCard } from '@shared/presentation/ui';
  import {
    instanceSettingsMutations,
    instanceSettingsQueries,
  } from '@base/features/instance-settings/presentation/instance-settings.queries.ts';
  import { instanceSettingsMessages as messages } from '@base/features/instance-settings/presentation/messages/instance-settings.messages.ts';
  import { errorTextOf, isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import LimitSetting from './LimitSetting.svelte';

  const settings = createQuery(() => instanceSettingsQueries.get());
  const retrying = $derived(isRetrying(settings));
  const update = createMutation(() => instanceSettingsMutations.setPersonalTokens());
  const updateLimit = createMutation(() => instanceSettingsMutations.setWorkspaceLimit());
  const updateJobsLimit = createMutation(() => instanceSettingsMutations.setPendingJobsLimit());

  const canManage = $derived(can(Permission.MANAGE_INSTANCE_SETTINGS));

  let confirming = $state(false);

  const toggle = (next: boolean) => {
    if (next) update.mutate(true);
    else confirming = true;
  };
</script>

<PageFrame width="column">
  <PageHeader title={t(messages.title)} description={t(messages.description)} />

  <div class="flex flex-col gap-4">
    <!-- The limits hold a number that is not saved: a refresh that fails keeps them. -->
    {#if isLoadFailed(settings)}
      <ErrorState
        message={errorTextOf(settings.error)}
        onRetry={() => void settings.refetch()}
        {retrying}
      />
    {:else if !settings.data}
      <ListSkeleton rows={1} rowClass="h-32 w-full rounded-xl" />
    {:else}
      <ApiAccessCard
        title={t(messages.personalTokens)}
        description={t(messages.personalTokensBody)}
        enabled={settings.data.personalTokensEnabled}
        disabled={update.isPending || !canManage}
        onToggle={toggle}
      />
      <p class="text-xs text-muted-foreground">{t(messages.hint)}</p>
      <LimitSetting
        id="workspace-limit"
        label={t(messages.workspaceLimit)}
        description={t(messages.workspaceLimitBody)}
        saveLabel={t(messages.workspaceLimitSave)}
        value={settings.data.workspaceLimit}
        disabled={!canManage}
        saving={updateLimit.isPending}
        onSave={(limit, done) => updateLimit.mutate(limit, { onSuccess: done })}
      />
      <LimitSetting
        id="pending-jobs-limit"
        label={t(messages.pendingJobsLimit)}
        description={t(messages.pendingJobsLimitBody)}
        saveLabel={t(messages.workspaceLimitSave)}
        value={settings.data.pendingJobsLimit}
        disabled={!canManage}
        saving={updateJobsLimit.isPending}
        onSave={(limit, done) => updateJobsLimit.mutate(limit, { onSuccess: done })}
      />
    {/if}
  </div>
</PageFrame>

<ConfirmOperationAlertDialog
  open={confirming}
  onOpenChange={open => (confirming = open)}
  title={t(messages.confirmTitle)}
  description={t(messages.confirmBody(settings.data?.activePersonalTokens ?? 0))}
  continueLabel={t(messages.confirm)}
  isLoading={update.isPending}
  onContinue={() => update.mutate(false, { onSuccess: () => (confirming = false) })}
/>
