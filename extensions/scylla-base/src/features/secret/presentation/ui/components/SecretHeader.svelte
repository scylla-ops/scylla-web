<script lang="ts">
  import { can, Permission } from '@platform/authz';
  import { createMutation } from '@scylla/core-sdk';
  import { FeatureHeader } from '@scylla/ui';
  import { createFeatureSelection } from '@scylla/ui/state';
  import { t } from '@scylla/ui/i18n';
  import { secretMutations } from '@base/features/secret/presentation/secret.queries.ts';
  import { secretMessages } from '@base/features/secret/presentation/messages/secret.messages.ts';

  interface Props {
    /** `undefined` with no list (it loads, or it did not load): no `0` shows then. */
    activeCount: number | undefined;
    secretIds: string[];
    projectId: string;
    onAddSecret?: () => void;
  }

  let { activeCount, secretIds, projectId, onAddSecret }: Props = $props();

  const deleteSecret = createMutation(() => secretMutations.remove(projectId));

  // A getter: the ids arrive later.
  const selection = createFeatureSelection('secrets', () => secretIds, {
    deleteItem: id => deleteSecret.mutateAsync(id),
  });

  const canCreate = $derived(can(Permission.CREATE_SECRET, { projectId }));
  const canDelete = $derived(can(Permission.DELETE_SECRET, { projectId }));
</script>

<FeatureHeader
  count={activeCount}
  label={t(secretMessages.secret)}
  pluralLabel={t(secretMessages.secrets)}
  onNew={onAddSecret}
  newLabel={t(secretMessages.newSecret)}
  canNew={canCreate}
  newDeniedReason={t(secretMessages.createDenied)}
  {canDelete}
  deleteDeniedReason={t(secretMessages.deleteDenied)}
  {...selection.headerProps}
/>
