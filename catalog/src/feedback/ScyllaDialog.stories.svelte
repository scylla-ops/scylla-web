<script module lang="ts">
  import { ScyllaDialog } from '@scylla/ui';
  import { Badge, Button, DialogFooter, Input } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import { ownFrame } from '../own-frame.ts';

  /**
   * The modal of the app. Use it for each modal, never `Dialog` and `DialogContent` directly. It
   * rebuilds its content at each opening, keeps its top edge at one place, and the body scrolls
   * under a sticky footer. `screens` lets an `IconField` open its editor over the whole dialog.
   */
  const { Story } = defineMeta({
    title: 'Feedback/ScyllaDialog',
    component: ScyllaDialog,
    parameters: { layout: 'fullscreen', docs: { story: ownFrame(560) } },
  });
</script>

<script lang="ts">
  let open = $state(true);
  const SIZES = ['md', 'lg', 'xl', '2xl', '4xl'] as const;
  let size = $state<(typeof SIZES)[number]>('xl');
</script>

{#snippet reopen()}
  <div class="p-4"><Button variant="outline" onclick={() => (open = true)}>Open again</Button></div>
{/snippet}

{#snippet form()}
  <Input aria-label="Email" placeholder="ada@example.com" />
  <DialogFooter>
    <Button variant="outline" data-dialog-dismiss onclick={() => (open = false)}>Cancel</Button>
    <Button onclick={() => (open = false)}>Invite</Button>
  </DialogFooter>
{/snippet}

{#snippet header()}
  <div class="flex items-center gap-2">
    <h2 class="text-lg">Invite a member</h2>
    <Badge variant="secondary">Beta</Badge>
  </div>
{/snippet}

<Story name="Dismissible" asChild>
  {@render reopen()}
  <ScyllaDialog
    {open}
    onOpenChange={next => (open = next)}
    title="Invite a member"
    description="We send an email with a link."
  >
    {@render form()}
  </ScyllaDialog>
</Story>

<Story name="Close button only" asChild>
  {@render reopen()}
  <ScyllaDialog {open} onOpenChange={next => (open = next)} title="Invite a member" dismissible="button">
    {@render form()}
  </ScyllaDialog>
</Story>

<Story name="Not dismissible" asChild>
  {@render reopen()}
  <ScyllaDialog {open} onOpenChange={next => (open = next)} title="Invite a member" dismissible={false}>
    {@render form()}
  </ScyllaDialog>
</Story>

<Story name="Sizes" asChild>
  {@render reopen()}
  <div class="flex gap-2 p-4">
    {#each SIZES as choice (choice)}
      <Button variant="outline" onclick={() => ((size = choice), (open = true))}>{choice}</Button>
    {/each}
  </div>
  <ScyllaDialog {open} onOpenChange={next => (open = next)} title="Invite a member" {size}>
    {@render form()}
  </ScyllaDialog>
</Story>

<Story name="Custom header" asChild>
  {@render reopen()}
  <ScyllaDialog {open} onOpenChange={next => (open = next)} {header}>
    {@render form()}
  </ScyllaDialog>
</Story>

<Story name="Long body, glow at the end" asChild>
  {@render reopen()}
  <ScyllaDialog {open} onOpenChange={next => (open = next)} title="Terms" description="Scroll to the end, then push.">
    {#each Array.from({ length: 24 }, (_, index) => index) as line (line)}
      <p class="text-sm text-muted-foreground">Line {line + 1}: a long text to make the body scroll.</p>
    {/each}
    <DialogFooter>
      <Button variant="outline" data-dialog-dismiss onclick={() => (open = false)}>Cancel</Button>
      <Button onclick={() => (open = false)}>Accept</Button>
    </DialogFooter>
  </ScyllaDialog>
</Story>
