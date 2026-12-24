<script lang="ts">
  import { sessionUserId } from '@base/features/login';
  import { can, Permission } from '@platform/authz';
  import { contextStore, scyllaNavigate } from '@platform/context';
  import { createMutation, createQuery, isRetrying } from '@scylla/core-sdk';
  import { ConfirmOperationAlertDialog, ErrorState, PageFrame } from '@scylla/ui';
  import { Skeleton } from '@scylla/ui/primitives';
  import { toRune } from '@scylla/ui/stores';
  import { t } from '@scylla/ui/i18n';
  import { setAppCrumbName } from '@base/features/apps/presentation/app-crumb.state.svelte.ts';
  import {
    credentialRows,
    lastUsedOf,
    type CredentialRow,
  } from '@base/features/apps/domain/structs/app-credentials.struct.ts';
  import { appMutations, appQueries } from '@base/features/apps/presentation/apps.queries.ts';
  import { credentialQueries } from '@base/features/apps/presentation/app-credentials.queries.ts';
  import RunnerDangerZone from '../RunnerDetails/RunnerDangerZone.svelte';
  import AppHeader from './AppHeader.svelte';
  import AppRolesCard from './AppRolesCard.svelte';
  import AppActivityCard from './AppActivityCard.svelte';
  import AppCredentialsCard from './AppCredentialsCard.svelte';
  import AddCredentialDialog from './AddCredentialDialog/AddCredentialDialog.svelte';
  import AppIconCard from '../components/AppIconCard/AppIconCard.svelte';
  import AppIconDialog from '../components/AppIconCard/AppIconDialog.svelte';
  import DeleteAppDialog from '../components/DeleteAppDialog/DeleteAppDialog.svelte';
  import DisabledBanner from '../components/DisabledBanner.svelte';
  import { appPageMessages } from '@base/features/apps/presentation/messages/app-page.messages.ts';
  import {
    errorTextOf,
    isLoadFailed,
    loadFailureOf,
    type LoadFailure,
  } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { runnerPageMessages } from '@base/features/apps/presentation/messages/runner-page.messages.ts';

  let { appId = '' }: { appId?: string } = $props();

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id ?? '');
  const target = $derived({ workspaceId });

  const canCreate = $derived(can(Permission.CREATE_APP, target));
  const canManage = $derived(can(Permission.DELETE_APP, target));
  const userId = sessionUserId() ?? '';
  /** As the server: its creator also ends the keys and the CI identities of an app, not a token. */
  const canEnd = (row: CredentialRow) =>
    can(Permission.REVOKE_APP_KEY, target) ||
    (row.kind !== 'token' && !!userId && app?.createdBy === userId);
  const canSetIcon = $derived(can(Permission.SET_APP_ICON, target));

  const details = createQuery(() => appQueries.byId(appId, workspaceId));
  const retrying = $derived(isRetrying(details));
  const tokens = createQuery(() => credentialQueries.tokens(appId));
  const identities = createQuery(() => credentialQueries.ciIdentities(appId));

  const disable = createMutation(() => appMutations.disable());
  const enable = createMutation(() => appMutations.enable());

  const app = $derived(details.data?.app);
  const failed = $derived(isLoadFailed(details));
  $effect(() => {
    setAppCrumbName(app?.name || undefined);
    return () => setAppCrumbName(undefined);
  });
  const rows = $derived(
    credentialRows(tokens.data ?? [], identities.data ?? [], details.data?.keys ?? [], new Date()),
  );
  const credentialsLoading = $derived(tokens.isPending || identities.isPending);

  const tokensFailure = $derived(loadFailureOf(tokens, appPageMessages.credentialsLoadError));
  const identitiesFailure = $derived(
    loadFailureOf(identities, appPageMessages.credentialsLoadError),
  );
  // The card keeps the credentials that loaded, and its error names the ones that are missing.
  const credentialsFailure = $derived.by((): LoadFailure | undefined => {
    const first = tokensFailure ?? identitiesFailure;
    if (!first) return undefined;
    const missing = !identitiesFailure
      ? appPageMessages.tokensNotLoaded
      : !tokensFailure
        ? appPageMessages.identitiesNotLoaded
        : appPageMessages.tokensAndIdentitiesNotLoaded;
    return {
      title: t(missing),
      message: first.message,
      retrying: !!tokensFailure?.retrying || !!identitiesFailure?.retrying,
      onRetry: () => {
        tokensFailure?.onRetry();
        identitiesFailure?.onRetry();
      },
    };
  });

  let disabling = $state(false);
  let adding = $state(false);
  let iconOpen = $state(false);
  let iconAvatar = $state(false);
  let deleting = $state(false);

  const openIcon = (avatar = false) => {
    iconAvatar = avatar;
    iconOpen = true;
  };
</script>

<PageFrame width="column">
  <AppHeader
    {app}
    loading={!app && !failed}
    onChangeIcon={canSetIcon ? () => openIcon() : undefined}
    onDisable={canManage ? () => (disabling = true) : undefined}
    onEnable={canManage ? () => enable.mutate(appId) : undefined}
    onDelete={canManage ? () => (deleting = true) : undefined}
  />

  {#if failed}
    <ErrorState
      message={errorTextOf(details.error)}
      onRetry={() => void details.refetch()}
      {retrying}
    />
  {:else if !app}
    <div class="flex flex-col gap-6" aria-busy="true">
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Skeleton class="h-40 w-full rounded-xl" />
        <Skeleton class="h-40 w-full rounded-xl" />
      </div>
      <Skeleton class="h-64 w-full rounded-xl" />
    </div>
  {:else}
    {#if app.disabledAt}
      <DisabledBanner
        disabledAt={app.disabledAt}
        onEnable={canManage ? () => enable.mutate(app.id) : undefined}
        enabling={enable.isPending}
      />
    {/if}

    <div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div class="min-w-0">
        <AppRolesCard
          {appId}
          {workspaceId}
          canRead={can(Permission.LIST_WORKSPACE_MEMBERS, target)}
          canManage={can(Permission.MANAGE_WORKSPACE_GRANTS, target)}
        />
      </div>
      <div class="flex flex-col gap-4">
        <AppActivityCard
          latest={lastUsedOf(rows)}
          loading={credentialsLoading}
          failed={!!credentialsFailure}
        />
        {#if canSetIcon}
          <AppIconCard {app} onChange={openIcon} />
        {/if}
      </div>
    </div>

    <AppCredentialsCard
      appId={app.id}
      {rows}
      loading={credentialsLoading}
      failure={credentialsFailure}
      onAdd={canCreate && !app.disabledAt ? () => (adding = true) : undefined}
      {canEnd}
    />

    {#if canManage}
      <RunnerDangerZone app onDelete={() => (deleting = true)} />
    {/if}
  {/if}
</PageFrame>

{#if app}
  <AddCredentialDialog
    open={adding}
    setOpen={open => (adding = open)}
    {app}
    {workspaceId}
    keysBefore={details.data?.keys.length ?? 0}
  />

  {#if canSetIcon}
    <AppIconDialog
      {app}
      open={iconOpen}
      onOpenChange={open => (iconOpen = open)}
      avatar={iconAvatar}
    />
  {/if}

  <DeleteAppDialog
    app
    open={deleting}
    onOpenChange={open => (deleting = open)}
    appId={app.id}
    appName={app.name}
    onDeleted={() => scyllaNavigate.goToWorkspaceRoute('/apps')}
  />

  <ConfirmOperationAlertDialog
    open={disabling}
    onOpenChange={open => (disabling = open)}
    title={t(runnerPageMessages.disableTitle(app.name))}
    description={t(runnerPageMessages.disableBody)}
    continueLabel={t(runnerPageMessages.disable)}
    isLoading={disable.isPending}
    onContinue={() => disable.mutate(app.id, { onSuccess: () => (disabling = false) })}
  />
{/if}
