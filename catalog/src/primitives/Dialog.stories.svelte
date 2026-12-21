<script module lang="ts">
  import {
    Button,
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogOverlay,
    DialogPortal,
    DialogTitle,
    DialogTrigger,
    Input,
  } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import { ownFrame } from '../own-frame.ts';

  /**
   * The parts of a modal dialog. Do not use them directly in a feature: use `ScyllaDialog`, which
   * keeps the dialog closable.
   */
  const { Story } = defineMeta({
    title: 'Primitives/Dialog',
    component: Dialog,
    // `DialogContent` puts itself in a `DialogPortal`, over a `DialogOverlay`.
    subcomponents: {
      DialogTrigger,
      DialogPortal,
      DialogOverlay,
      DialogContent,
      DialogHeader,
      DialogTitle,
      DialogDescription,
      DialogFooter,
      DialogClose,
    },
    parameters: { layout: 'fullscreen', docs: { story: ownFrame(480) } },
  });
</script>

<Story name="Open" asChild>
  <Dialog open>
    <DialogTrigger>
      {#snippet child({ props })}<Button {...props}>Open</Button>{/snippet}
    </DialogTrigger>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Rename the pipeline</DialogTitle>
        <DialogDescription>The id of the pipeline does not change.</DialogDescription>
      </DialogHeader>
      <Input value="build" aria-label="Name" />
      <DialogFooter>
        <DialogClose>
          {#snippet child({ props })}<Button variant="outline" {...props}>Cancel</Button>{/snippet}
        </DialogClose>
        <Button>Save</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</Story>

<!-- A step count or a hint on the left of the buttons; above them on a phone. -->
<Story name="Footer with a note" asChild>
  <Dialog open>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Add an app</DialogTitle>
        <DialogDescription>Give the app a name.</DialogDescription>
      </DialogHeader>
      <Input value="deploy-bot" aria-label="Name" />
      <DialogFooter note="Step 1 of 3">
        <DialogClose>
          {#snippet child({ props })}<Button variant="outline" {...props}>Cancel</Button>{/snippet}
        </DialogClose>
        <Button>Next</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</Story>

<Story name="Closed" asChild>
  <div class="p-4">
    <Dialog>
      <DialogTrigger>
        {#snippet child({ props })}<Button {...props}>Open the dialog</Button>{/snippet}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename the pipeline</DialogTitle>
          <DialogDescription>The id of the pipeline does not change.</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  </div>
</Story>
