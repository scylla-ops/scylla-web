<script lang="ts">
  import KeyRoundIcon from '@lucide/svelte/icons/key-round';
  import { can, Permission } from '@platform/authz';
  import { EmptyState, ErrorState, ListSkeleton } from '@scylla/ui';
  import { createQuery, isRetrying } from '@scylla/core-sdk';
  import { t } from '@scylla/ui/i18n';
  import { ScyllaError } from '@shared/utils/scylla-error.ts';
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
  const retrying = $derived(isRetrying(secretsQuery));
  const errorMessage = $derived(
    secretsQuery.error instanceof ScyllaError
      ? secretsQuery.error.userMessage()
      : t(secretMessages.loadError),
  );

  let isCreateDialogOpen = $state(false);
  const canCreate = $derived(can(Permission.CREATE_SECRET, { projectId }));
</script>

{#if projectId}
  <div class="flex min-h-full w-full shrink-0 flex-col gap-4 pb-20" data-tour="secrets">
    <SecretHeader
      {projectId}
      activeCount={secretsQuery.data ? secrets.length : undefined}
      secretIds={secrets.map(secret => secret.id)}
      onAddSecret={() => (isCreateDialogOpen = true)}
    />
    <div class="-m-1 overflow-hidden p-1">
      {#if secretsQuery.isLoading && !retrying}
        <ListSkeleton variant="table" rows={5} rowClass={SECRET_SKELETON_CARD} />
      {:else if secretsQuery.isError || retrying}
        <ErrorState message={errorMessage} onRetry={() => void secretsQuery.refetch()} {retrying} />
      {:else if secrets.length === 0}
        <EmptyState
          icon={KeyRoundIcon}
          title={t(secretMessages.emptyTitle)}
          description={t(secretMessages.emptyBody)}
          action={canCreate
            ? { label: t(secretMessages.newSecret), onSelect: () => (isCreateDialogOpen = true) }
            : undefined}
        />
      {:else}
        <SecretList {secrets} {projectId} />
      {/if}
      <CreateSecretDialog
        {projectId}
        open={isCreateDialogOpen}
        setOpen={next => (isCreateDialogOpen = next)}
      />
    </div>
  </div>
{/if}
