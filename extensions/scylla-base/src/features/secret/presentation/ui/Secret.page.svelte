<script lang="ts">
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import { can, Permission } from '@platform/authz';
  import { contextStore, onOpenRequest } from '@platform/context';
  import { AddRow, EmptyState, enter, ErrorState, ListSkeleton, PageFrame } from '@scylla/ui';
  import { createQuery } from '@scylla/core-sdk';
  import { t } from '@scylla/ui/i18n';
  import { createSelection } from '@scylla/ui/state';
  import { toRune } from '@scylla/ui/stores';
  import { askAdminOf } from '@shared/presentation/messages/ask-admin.messages.ts';
  import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
  import { secretMessages } from '@base/features/secret/presentation/messages/secret.messages.ts';
  import { secretQueries } from '../secret.queries.ts';
  import CreateSecretDialog from './CreateSecretDialog/CreateSecretDialog.svelte';
  import SecretHeader from './components/SecretHeader.svelte';
  import SecretList from './components/SecretList/SecretList.svelte';
  import { SECRET_SKELETON_CARD } from './components/SecretList/secret-list.columns.ts';

  interface Props {
    projectId?: string;
  }

  let { projectId }: Props = $props();

  // The children need a defined id, so the page still checks it.
  const secretsQuery = createQuery(() => secretQueries.byProject(projectId ?? ''));
  const secrets = $derived(secretsQuery.data ?? []);
  const failure = $derived(titledLoadFailureOf(secretsQuery, secretMessages.loadError));

  const context = toRune(contextStore);
  const selection = createSelection('secrets');

  let isCreateDialogOpen = $state(false);
  const canCreate = $derived(can(Permission.CREATE_SECRET, { projectId }));
  // `?add`: the "+" of the sidebar.
  onOpenRequest('add', () => {
    if (canCreate) isCreateDialogOpen = true;
  });
</script>

{#if projectId}
  <PageFrame data-tour="secrets">
    <SecretHeader
      {projectId}
      activeCount={secretsQuery.data ? secrets.length : undefined}
      secretIds={secrets.map(secret => secret.id)}
      onAddSecret={() => (isCreateDialogOpen = true)}
    />
    {#if failure}
      <!-- A child of the page column, as in the triggers: it takes the height that is free. -->
      <ErrorState {...failure} />
    {:else if secretsQuery.isLoading}
      <ListSkeleton variant="table" rows={5} rowClass={SECRET_SKELETON_CARD} />
    {:else}
      <!-- The fade is here: in a nested block, the table or the state would come with none. -->
      <div class="-m-1 overflow-hidden p-1" in:enter>
        {#if secrets.length === 0}
          <EmptyState
            icon={KeyRoundIcon}
            title={t(secretMessages.emptyTitle)}
            description={canCreate
              ? t(secretMessages.emptyBody)
              : t(askAdminOf(context().workspace.name ?? ''))}
            action={canCreate
              ? { label: t(secretMessages.newSecret), onSelect: () => (isCreateDialogOpen = true) }
              : undefined}
          />
        {:else}
          <!-- A box of its own: the table has 100% height, and would push the row out of the clip. -->
          <div><SecretList {secrets} {projectId} /></div>
          <AddRow
            label={t(secretMessages.newSecret)}
            shown={canCreate && selection.selectedIds.length === 0}
            onclick={() => (isCreateDialogOpen = true)}
          />
        {/if}
      </div>
    {/if}
    <CreateSecretDialog
      {projectId}
      open={isCreateDialogOpen}
      setOpen={next => (isCreateDialogOpen = next)}
    />
  </PageFrame>
{/if}
