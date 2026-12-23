<script lang="ts">
  import { ConfirmOperationAlertDialog } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { addRunnerMessages as messages } from '@base/features/apps/presentation/messages/add-runner.messages.ts';

  interface Props {
    open: boolean;
    name: string;
    deleting: boolean;
    onStay: () => void;
    onKeep: () => void;
    onDelete: () => void;
  }

  let { open, name, deleting, onStay, onKeep, onDelete }: Props = $props();
</script>

<ConfirmOperationAlertDialog
  {open}
  onOpenChange={next => {
    if (!next) onStay();
  }}
  title={t(messages.leaveTitle(name))}
  description={t(messages.leaveBody)}
  cancelLabel={t(messages.stay)}
  alternative={{ label: t(messages.keepRunner), onSelect: onKeep }}
  continueLabel={t(messages.deleteRunner)}
  onContinue={onDelete}
  isLoading={deleting}
/>
