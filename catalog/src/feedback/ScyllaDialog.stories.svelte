<script module lang="ts">
  import { ScyllaDialog } from '@scylla/ui';
  import { Badge, Button, DialogFooter, Input } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';

  const { Story } = defineMeta({
    title: 'Feedback/ScyllaDialog',
    component: ScyllaDialog,
    parameters: { layout: 'fullscreen' },
  });
</script>

<script lang="ts">
  let open = $state(true);
  const SIZES = ['md', 'lg', 'xl', '2xl', '4xl'] as const;
  let size = $state<(typeof SIZES)[number]>('xl');
  let tall = $state(false);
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

<!-- While its call runs: the close button is off in its place, Escape and a click outside do
     nothing, and the dialog turns off its own Cancel. -->
<Story name="Busy, while its call runs" asChild>
  {@render reopen()}
  <ScyllaDialog {open} onOpenChange={next => (open = next)} title="Invite a member" busy>
    <Input aria-label="Email" placeholder="ada@example.com" />
    <DialogFooter>
      <Button variant="outline" data-dialog-dismiss disabled>Cancel</Button>
      <Button disabled>Invite</Button>
    </DialogFooter>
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

<!-- `stable` is measured at 1280 px. Below 640 px the card takes all the room under its top edge:
     its bottom edge stays 16 px above the bottom of the screen at each step, the tall step
     scrolls, and the footer stays at the bottom of the card. -->
<Story name="Stable, on a phone" asChild globals={{ viewport: { value: '375-812' } }}>
  {@render reopen()}
  <ScyllaDialog
    {open}
    onOpenChange={next => (open = next)}
    title="Add an app"
    size="xl"
    stable={30}
  >
    {#if tall}
      {#each Array.from({ length: 16 }, (_, index) => index) as line (line)}
        <p class="text-sm text-muted-foreground">Permission {line + 1}: a line of the tall step.</p>
      {/each}
    {:else}
      <Input aria-label="Name" placeholder="release-bot" />
    {/if}
    <DialogFooter note={tall ? 'Step 2 of 2' : 'Step 1 of 2'}>
      <Button variant="outline" onclick={() => (tall = false)} disabled={!tall}>Back</Button>
      <Button onclick={() => (tall = true)} disabled={tall}>Next</Button>
    </DialogFooter>
  </ScyllaDialog>
</Story>
