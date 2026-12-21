<script lang="ts">
  import ScyllaDialog from './ScyllaDialog.svelte';
  import { Button, DialogFooter, Input } from '../../primitives/index.ts';

  let open = $state(true);
</script>

<ScyllaDialog {open} onOpenChange={next => (open = next)} title="Delete my account">
  <p>Your projects and your pipelines go with your account.</p>
  <Input aria-label="Password" autofocus />
  <DialogFooter note="This cannot be undone.">
    <Button variant="destructive">Delete my account</Button>
    <Button variant="outline">Keep my account</Button>
    <Button variant="outline" data-dialog-dismiss onclick={() => (open = false)}>Cancel</Button>
  </DialogFooter>
</ScyllaDialog>
