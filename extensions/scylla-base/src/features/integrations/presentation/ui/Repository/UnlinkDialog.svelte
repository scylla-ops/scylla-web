<script lang="ts">
  import { ConfirmOperationAlertDialog } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { repositoryMessages as messages } from '@base/features/integrations/presentation/messages/repository.messages.ts';

  interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** For example acme/api. */
    name: string;
    /** What stops, one line each. */
    stops: string[];
    loading: boolean;
    onContinue: () => void;
  }

  let { open, onOpenChange, name, stops, loading, onContinue }: Props = $props();
</script>

<!-- The parent owns `open`: the dialog stays open and disabled until the unlink settles. -->
<ConfirmOperationAlertDialog
  {open}
  {onOpenChange}
  title={t(messages.unlinkTitle(name))}
  description={t(messages.unlinkBody)}
  cancelLabel={t(messages.cancel)}
  continueLabel={t(messages.unlink)}
  {onContinue}
  isLoading={loading}
>
  {#snippet body()}
    <ul class="flex list-disc flex-col gap-1.5 pl-5 text-sm">
      {#each stops as stop (stop)}
        <li>{stop}</li>
      {/each}
    </ul>
  {/snippet}
</ConfirmOperationAlertDialog>
