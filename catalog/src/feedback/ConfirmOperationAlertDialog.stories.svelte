<script module lang="ts">
  import { ConfirmOperationAlertDialog } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';

  const { Story } = defineMeta({
    title: 'Feedback/ConfirmOperationAlertDialog',
    component: ConfirmOperationAlertDialog,
    parameters: { layout: 'fullscreen' },
  });
</script>

<script lang="ts">
  let open = $state(true);
</script>

{#snippet reopen()}
  <div class="p-4"><Button variant="outline" onclick={() => (open = true)}>Open again</Button></div>
{/snippet}

<Story name="Destructive" asChild>
  {@render reopen()}
  <ConfirmOperationAlertDialog
    {open}
    onOpenChange={next => (open = next)}
    onContinue={() => (open = false)}
    title="Delete the pipeline?"
    description="Its runs and its logs will be deleted. You can't undo this."
    continueLabel="Delete"
  />
</Story>

<Story name="Default" asChild>
  {@render reopen()}
  <ConfirmOperationAlertDialog
    {open}
    onOpenChange={next => (open = next)}
    onContinue={() => (open = false)}
    title="Reactivate the user?"
    description="The user can sign in again."
    continueLabel="Reactivate"
    variant="default"
  />
</Story>

<Story name="Loading" asChild>
  <ConfirmOperationAlertDialog
    open
    onOpenChange={() => {}}
    onContinue={() => {}}
    title="Delete the pipeline?"
    continueLabel="Delete"
    isLoading
  />
</Story>

<!-- "Cancel" goes to the left edge, the two actions stay on the right. -->
<Story name="Second action" asChild>
  {@render reopen()}
  <ConfirmOperationAlertDialog
    {open}
    onOpenChange={next => (open = next)}
    onContinue={() => (open = false)}
    title="Leave the runner setup?"
    description="The runner is registered but not started."
    cancelLabel="Stay"
    alternative={{ label: 'Keep', onSelect: () => (open = false) }}
    continueLabel="Delete"
  />
</Story>

<!-- The main action waits for the body; "Cancel" stays on. -->
<Story name="Main action disabled" asChild>
  <ConfirmOperationAlertDialog
    open
    onOpenChange={() => {}}
    onContinue={() => {}}
    title="Commit the pipeline to the repository?"
    continueLabel="Commit"
    variant="default"
    continueDisabled
  />
</Story>

<Story name="Default description" asChild>
  <ConfirmOperationAlertDialog
    open
    onOpenChange={() => {}}
    onContinue={() => {}}
    title="Delete the secret “DATABASE_URL”?"
    continueLabel="Delete"
  />
</Story>
