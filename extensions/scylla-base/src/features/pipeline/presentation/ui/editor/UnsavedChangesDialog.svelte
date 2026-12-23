<script lang="ts">
  import { ConfirmOperationAlertDialog } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { pipelineMessages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';

  interface Props {
    open: boolean;
    onStay: () => void;
    onLeave: () => void;
  }

  let { open, onStay, onLeave }: Props = $props();
</script>

<ConfirmOperationAlertDialog
  {open}
  onOpenChange={next => {
    if (!next) onStay();
  }}
  title={t(pipelineMessages.leaveTitle)}
  description={t(pipelineMessages.leaveBody)}
  cancelLabel={t(pipelineMessages.leaveStay)}
  continueLabel={t(pipelineMessages.leaveAnyway)}
  onContinue={onLeave}
/>
