<script lang="ts">
  import type { Snippet } from 'svelte';
  import ScyllaDialog from '../ScyllaDialog/ScyllaDialog.svelte';
  import SecretRevealChecklist from './SecretRevealChecklist.svelte';

  interface Props {
    open: boolean;
    title: string;
    description: string;
    /** Blurred until revealed. */
    secret: string;
    /** E.g. the entity id. */
    secretLabel: string;
    copyToast?: string;
    secretStepTitle?: string;
    /** Shown once the secret is revealed, e.g. the run instructions. */
    secondStep?: { title: string; content: Snippet };
    /** Shown under the secret once revealed, when there is no second step. */
    revealedNote?: string;
    footerNote?: string;
    /** The user confirmed the copy. The caller closes the dialog. */
    onClose: () => void;
  }

  let { open, ...checklist }: Props = $props();
</script>

<!--
  Cannot be dismissed: the checklist closes it once the secret was revealed. The card has no
  padding, thus its footer does not take the 24 px of padding of the sticky footer of a dialog
  back: the same selector replaces each of these values, and the card does not scroll.
-->
<ScyllaDialog
  {open}
  onOpenChange={() => {}}
  dismissible={false}
  class="gap-0 p-0 [&_[data-slot=dialog-footer]]:bottom-0 [&_[data-slot=dialog-footer]]:mb-0 [&_[data-slot=dialog-footer]]:pb-4"
>
  <SecretRevealChecklist {...checklist} />
</ScyllaDialog>
