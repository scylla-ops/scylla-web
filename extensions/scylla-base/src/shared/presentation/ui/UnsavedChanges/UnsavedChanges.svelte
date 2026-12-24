<script lang="ts">
  import { ConfirmOperationAlertDialog } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { sharedFormMessages as messages } from '@shared/presentation/messages/form.messages.ts';
  import { holdLeave } from './hold-leave.effect.svelte.ts';

  interface Props {
    /** The form holds a value that is not saved. False before the page leaves after a save. */
    dirty: boolean;
  }

  let { dirty }: Props = $props();

  let leave = $state.raw<(() => void) | null>(null);
  holdLeave(
    () => dirty,
    go => (leave = go),
  );

  const leaveNow = () => {
    const go = leave;
    leave = null;
    go?.();
  };
</script>

<!-- The question of a form that is a whole page, before a navigation loses what it holds. -->
<ConfirmOperationAlertDialog
  open={leave !== null}
  onOpenChange={open => !open && (leave = null)}
  onContinue={leaveNow}
  title={t(messages.leaveTitle)}
  description={t(messages.leaveBody)}
  cancelLabel={t(messages.leaveStay)}
  continueLabel={t(messages.leaveAnyway)}
/>
