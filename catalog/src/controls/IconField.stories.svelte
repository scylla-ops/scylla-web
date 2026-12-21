<script module lang="ts">
  import {
    FormItemType,
    IconField,
    ScyllaDialog,
    ScyllaForm,
    type FormItem,
    type IconChoice,
  } from '@scylla/ui';
  import { Button, DialogFooter, Input, Label } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import { ownFrame } from '../own-frame.ts';
  import Specimen from '../Specimen.svelte';

  /**
   * The icon field of a form that creates or edits an entity: the preview, then "Change the icon"
   * and Reset. The button opens the `IconPicker` on a second screen. Nothing is saved: the owner
   * sends the choice with the other fields.
   */
  const { Story } = defineMeta({
    title: 'Controls/IconField',
    component: IconField,
    parameters: { docs: { story: ownFrame(640) } },
  });

  const RECENT = ['#E879F9', '#F97316', '#22D3EE', '#4338CA'];

  const PROJECT: readonly FormItem<'name' | 'description'>[] = [
    {
      id: 'name',
      type: FormItemType.Input,
      inputType: 'text',
      label: 'Project name',
      defaultValue: 'web',
    },
    {
      id: 'description',
      type: FormItemType.Input,
      inputType: 'text',
      label: 'Description',
      defaultValue: 'The web app',
      optional: true,
    },
  ];
</script>

<script lang="ts">
  let glyph = $state<IconChoice>({ kind: 'glyph', name: 'rocket', color: '#E879F9' });
  let fallback = $state<IconChoice>({ kind: 'default' });
  let runner = $state<IconChoice>({ kind: 'default' });
  let project = $state<IconChoice>({ kind: 'glyph', name: 'rocket', color: 'chart-2' });
  let workspace = $state<IconChoice>({ kind: 'glyph', name: 'key', color: 'chart-4' });
  let page = $state<IconChoice>({ kind: 'default' });
  let open = $state(true);
</script>

<Story name="Cases" asChild>
  <div class="flex flex-wrap items-start gap-8">
    <Specimen label="glyph in a free color" class="w-[464px]">
      <IconField value={glyph} onchange={choice => (glyph = choice)} recent={RECENT} />
    </Specimen>
    <Specimen label="default icon" class="w-[464px]">
      <IconField value={fallback} onchange={choice => (fallback = choice)} />
    </Specimen>
    <Specimen label="default icon of a runner" class="w-[464px]">
      <IconField
        value={runner}
        onchange={choice => (runner = choice)}
        defaultGlyph="bot"
        defaultColor="info"
      />
    </Specimen>
    <Specimen label="disabled" class="w-[464px]">
      <IconField value={glyph} onchange={() => {}} disabled />
    </Specimen>
  </div>
</Story>

<!-- The field in the `leading` snippet of a form, as in « Edit » of a project. -->
<Story name="In a form" asChild>
  <Specimen label="edit a project" class="w-full max-w-[464px]">
    <div class="w-full">
      <ScyllaForm
        items={PROJECT}
        onSubmit={() => {}}
        buttonLabel="Save"
        autofocus={false}
        class="w-full"
      >
        {#snippet leading()}
          <IconField value={project} onchange={choice => (project = choice)} recent={RECENT} />
        {/snippet}
      </ScyllaForm>
    </div>
  </Specimen>
</Story>

<!-- On a page, as « New project »: the field is its own second screen, and makes room for it. -->
<Story name="On a page" asChild>
  <div class="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6">
    <ScyllaForm
      items={PROJECT}
      class="gap-4 rounded-xl border bg-card p-5"
      onSubmit={() => {}}
      buttonLabel="Create project"
      autofocus={false}
    >
      {#snippet leading()}
        <IconField value={page} onchange={choice => (page = choice)} recent={RECENT} />
      {/snippet}
    </ScyllaForm>
  </div>
</Story>

<!-- In a dialog with `screens`, as « Edit » of a workspace: the editor is a second screen. -->
<Story name="In a dialog" asChild>
  <div class="p-4"><Button variant="outline" onclick={() => (open = true)}>Open again</Button></div>
  <ScyllaDialog
    {open}
    onOpenChange={next => (open = next)}
    title="Edit workspace"
    description="Update the name and the address of the workspace."
    screens
  >
    <ScyllaForm items={PROJECT} onSubmit={() => (open = false)} autofocus={false}>
      {#snippet leading()}
        <IconField value={workspace} onchange={choice => (workspace = choice)} recent={RECENT} />
      {/snippet}
      {#snippet footer({ isValid })}
        <DialogFooter>
          <Button variant="outline" data-dialog-dismiss onclick={() => (open = false)}>Cancel</Button>
          <Button type="submit" disabled={!isValid}>Save</Button>
        </DialogFooter>
      {/snippet}
    </ScyllaForm>
  </ScyllaDialog>
</Story>

<!-- With `screens` and `stable`, as a dialog with steps: the dialog keeps one height of 40 rem,
     the footer stays at its bottom, and the editor takes the whole dialog. The header, the body
     and the `DialogFooter` are direct children of the dialog: a footer in a `<form>` stays under
     the fields. -->
<Story name="In a stable dialog" asChild>
  <div class="p-4"><Button variant="outline" onclick={() => (open = true)}>Open again</Button></div>
  <ScyllaDialog
    {open}
    onOpenChange={next => (open = next)}
    title="Edit workspace"
    description="Update the name and the address of the workspace."
    screens
    stable={40}
  >
    <IconField value={workspace} onchange={choice => (workspace = choice)} recent={RECENT} />
    <div class="grid gap-2">
      <Label for="stable-dialog-name">Workspace name</Label>
      <Input id="stable-dialog-name" value="Acme" />
    </div>
    <DialogFooter>
      <Button variant="outline" data-dialog-dismiss onclick={() => (open = false)}>Cancel</Button>
      <Button onclick={() => (open = false)}>Save</Button>
    </DialogFooter>
  </ScyllaDialog>
</Story>
