<script module lang="ts">
  import { FormActions } from '@scylla/ui';
  import { Button } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  const { Story } = defineMeta({ title: 'Forms/FormActions', component: FormActions });
</script>

<Story name="Cases" asChild>
  <div class="grid max-w-4xl gap-10">
    <Specimen label="the last row of a form" class="w-full">
      <FormActions>
        <Button variant="outline">Back</Button>
        <Button>Create project</Button>
      </FormActions>
    </Specimen>
    <Specimen label="sticky: a form taller than the screen" class="w-full">
      <FormActions sticky>
        <Button variant="outline">Cancel</Button>
        <Button>Save</Button>
      </FormActions>
    </Specimen>
  </div>
</Story>
