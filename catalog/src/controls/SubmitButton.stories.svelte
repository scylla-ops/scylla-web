<script module lang="ts">
  import SaveIcon from '@lucide/svelte/icons/save';
  import { SubmitButton } from '@scylla/ui';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  const { Story } = defineMeta({
    title: 'Controls/SubmitButton',
    component: SubmitButton,
    args: { label: 'Save', pending: false, blocked: false },
  });
</script>

<Story name="Playground" />

<Story name="States" asChild>
  <div class="flex flex-wrap items-end gap-8">
    <Specimen label="idle"><SubmitButton label="Create project" /></Specimen>
    <Specimen label="pending: a spinner, same width">
      <SubmitButton label="Create project" pending />
    </Specimen>
    <Specimen label="with an icon"><SubmitButton label="Save" icon={SaveIcon} /></Specimen>
    <Specimen label="with an icon, pending">
      <SubmitButton label="Save" icon={SaveIcon} pending />
    </Specimen>
    <Specimen label="pending label: the text changes">
      <SubmitButton label="Delete" pendingLabel="Deleting..." variant="destructive" pending />
    </Specimen>
    <Specimen label="blocked: a missing right only"><SubmitButton label="Save" blocked /></Specimen>
  </div>
</Story>
