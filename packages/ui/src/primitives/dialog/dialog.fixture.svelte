<script lang="ts">
  import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
  } from '../index.ts';

  let { note }: { note?: string } = $props();
</script>

<Dialog>
  <DialogTrigger>Open</DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Create a secret</DialogTitle>
      <DialogDescription>It will be available to every pipeline.</DialogDescription>
    </DialogHeader>
    <DialogFooter {note}>
      <button type="button">Cancel</button>
      <button type="button">Create</button>
    </DialogFooter>
  </DialogContent>
</Dialog>
