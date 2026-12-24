<script lang="ts">
  import { MediaQuery } from 'svelte/reactivity';
  import PlugIcon from '@lucide/svelte/icons/plug';
  import { can, Permission } from '@platform/authz';
  import { contextStore, onOpenRequest, scyllaNavigate } from '@platform/context';
  import { createMutation, createQuery, isRetrying } from '@scylla/core-sdk';
  import {
    AddRow,
    ConfirmOperationAlertDialog,
    EmptyState,
    enter,
    ErrorState,
    FeatureHeader,
    ListSkeleton,
    PageFrame,
  } from '@scylla/ui';
  import {
    Table,
    TableBody,
    TableFrame,
    TableHead,
    TableHeader,
    TableRow,
    TABLE_NAME_COLUMN_CLASS,
    TABLE_TEXT_COLUMN_CLASS,
  } from '@scylla/ui/primitives';
  import { createDialogTarget } from '@scylla/ui/state';
  import { toRune } from '@scylla/ui/stores';
  import { t } from '@scylla/ui/i18n';
  import { errorTextOf, isLoadFailed } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';
  import { appMutations, appQueries } from '@base/features/apps/presentation/apps.queries.ts';
  import AddAppDialog from '../AddAppDialog/AddAppDialog.svelte';
  import AppRow from './AppRow.svelte';
  import { APP_SKELETON_CARD } from './app-card.ts';
  import { appsMessages } from '@base/features/apps/presentation/messages/apps.messages.ts';
  import { appsListMessages as messages } from '@base/features/apps/presentation/messages/apps-list.messages.ts';

  const phone = new MediaQuery('(max-width: 639px)');

  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id ?? '');
  const workspaceName = $derived(context().workspace.name ?? '');
  const target = $derived({ workspaceId });

  const canCreate = $derived(can(Permission.CREATE_APP, target));
  const canManage = $derived(can(Permission.DELETE_APP, target));
  const canReadApp = $derived(can(Permission.READ_APP, target));
  const canReadRoles = $derived(can(Permission.LIST_WORKSPACE_MEMBERS, target));

  const apps = createQuery(() => appQueries.list(workspaceId, 'others'));
  const retrying = $derived(isRetrying(apps));
  const appIds = $derived((apps.data ?? []).map(app => app.id));
  const roles = createQuery(() =>
    appQueries.appRoles(workspaceId, workspaceName, appIds, canReadRoles),
  );

  const disable = createMutation(() => appMutations.disable());
  const enable = createMutation(() => appMutations.enable());
  const remove = createMutation(() => appMutations.remove());

  let addOpen = $state(false);
  // `?add`: the "+" of the sidebar.
  onOpenRequest('add', () => {
    if (canCreate) addOpen = true;
  });
  const disabling = createDialogTarget<AppEntity>();
  const deleting = createDialogTarget<AppEntity>();

  const openApp = (id: string) => scyllaNavigate.goToWorkspaceRoute(`/apps/${id}`);
</script>

{#snippet blurb()}
  <p class="max-w-3xl text-sm text-muted-foreground">{t(messages.blurb)}</p>
{/snippet}

<PageFrame data-tour="apps">
  <FeatureHeader
    count={apps.data?.length}
    label={t(appsMessages.app)}
    pluralLabel={t(appsMessages.apps)}
    underLabel={blurb}
    onNew={() => (addOpen = true)}
    newLabel={t(messages.add)}
    canNew={canCreate}
    newDeniedReason={t(messages.needCreate(workspaceName))}
  />

  {#if isLoadFailed(apps)}
    <ErrorState message={errorTextOf(apps.error)} onRetry={() => void apps.refetch()} {retrying} />
  {:else if apps.isPending}
    <!-- Pending, not loading: the query waits for the permissions before its first call. -->
    <!-- Cards on a phone, else the table, which scrolls in a narrow box. -->
    <ListSkeleton
      variant="table"
      rows={5}
      narrow={phone.current ? 'cards' : 'table'}
      class="gap-3"
      rowClass="{APP_SKELETON_CARD} rounded-xl"
    />
  {:else if (apps.data ?? []).length === 0}
    <EmptyState
      icon={PlugIcon}
      title={canCreate ? t(messages.firstTitle) : t(messages.emptyTitle)}
      description={canCreate ? t(messages.firstBody) : t(messages.askAdmin(workspaceName))}
      action={canCreate ? { label: t(messages.add), onSelect: () => (addOpen = true) } : undefined}
    />
  {:else}
    <!-- The fade is here: in a nested block, the cards or the table would come with none. -->
    <div in:enter>
      {#if phone.current}
        <div class="flex flex-col gap-3">
          {#each apps.data ?? [] as app (app.id)}
            <AppRow
              {app}
              roles={roles.data?.get(app.id)}
              showRoles={canReadRoles}
              {canReadApp}
              asCard
              onOpen={() => openApp(app.id)}
              onDisable={canManage ? () => disabling.open(app) : undefined}
              onEnable={canManage ? () => enable.mutate(app.id) : undefined}
              onDelete={canManage ? () => deleting.open(app) : undefined}
            />
          {/each}
        </div>
      {:else}
        <TableFrame class="@container">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead class={TABLE_NAME_COLUMN_CLASS}>{t(messages.columnApp)}</TableHead>
                <TableHead class={TABLE_TEXT_COLUMN_CLASS}>{t(messages.columnCredentials)}</TableHead>
                {#if canReadRoles}
                  <TableHead class={TABLE_TEXT_COLUMN_CLASS}>{t(messages.columnAccess)}</TableHead>
                {/if}
                <!-- In a narrow frame, the page of the app has it. -->
                <TableHead class="@max-3xl:hidden">{t(messages.columnLastUsed)}</TableHead>
                <TableHead class="w-16">
                  <span class="sr-only">{t(messages.columnActions)}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {#each apps.data ?? [] as app (app.id)}
                <AppRow
                  {app}
                  roles={roles.data?.get(app.id)}
                  showRoles={canReadRoles}
                  {canReadApp}
                  onOpen={() => openApp(app.id)}
                  onDisable={canManage ? () => disabling.open(app) : undefined}
                  onEnable={canManage ? () => enable.mutate(app.id) : undefined}
                  onDelete={canManage ? () => deleting.open(app) : undefined}
                />
              {/each}
            </TableBody>
          </Table>
        </TableFrame>
      {/if}
      <AddRow label={t(messages.add)} shown={canCreate} onclick={() => (addOpen = true)} />
    </div>
  {/if}
</PageFrame>

{#if workspaceId}
  <AddAppDialog open={addOpen} setOpen={open => (addOpen = open)} {workspaceId} {workspaceName} />
{/if}

<ConfirmOperationAlertDialog
  open={!!disabling.current}
  onOpenChange={open => {
    if (!open) disabling.close();
  }}
  title={t(messages.disableTitle(disabling.shown?.name ?? ''))}
  description={t(messages.disableBody)}
  continueLabel={t(messages.disable)}
  isLoading={disable.isPending}
  onContinue={() => {
    if (disabling.current) disable.mutate(disabling.current.id, { onSuccess: disabling.close });
  }}
/>

<ConfirmOperationAlertDialog
  open={!!deleting.current}
  onOpenChange={open => {
    if (!open) deleting.close();
  }}
  title={t(messages.deleteTitle(deleting.shown?.name ?? ''))}
  description={t(messages.deleteBody)}
  continueLabel={t(messages.delete)}
  isLoading={remove.isPending}
  onContinue={() => {
    if (deleting.current) remove.mutate(deleting.current.id, { onSuccess: deleting.close });
  }}
/>
