<script lang="ts">
  import { i18n } from '@lingui/core';
  import { ScyllaDialog } from '@scylla/ui';
  import { userName } from '@shared/presentation/ui';
  import type { UserEntity } from '@base/features/user/domain/entities/user.entity.ts';
  import { userMessages } from '@base/features/user/presentation/messages/user.messages.ts';
  import InstanceRolesForm from './InstanceRolesForm.svelte';

  interface Props {
    open: boolean;
    /** It stays while the dialog closes: give `shown` of a dialog target. */
    user: UserEntity | null;
    onClose: () => void;
  }

  let { open, user, onClose }: Props = $props();

  const name = $derived(user ? userName(user) : '');
</script>

<!-- The form is built again at each opening: it starts with no change, and keeps its ticks while the dialog closes. -->
<ScyllaDialog
  {open}
  onOpenChange={next => {
    if (!next) onClose();
  }}
  title={i18n._(userMessages.instanceRolesOf(name))}
  description={i18n._(userMessages.instanceRolesHint(name))}
>
  <InstanceRolesForm {user} {onClose} />
</ScyllaDialog>
