<script module lang="ts">
  import { FormActions } from '@scylla/ui';
  import { Button, Input, Label } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  const FIELDS = [1, 2, 3, 4, 5, 6];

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
    <Specimen label="sticky: a form taller than its scroll area" class="w-full">
      <!-- The bottom padding of the scroll area is that of the shell: the row goes through it. -->
      <div class="h-80 w-full overflow-y-auto rounded-xl border bg-background px-4 pt-4 pb-2 md:pb-8">
        <div class="flex flex-col gap-6">
          <div class="flex flex-col gap-4">
            {#each FIELDS as field (field)}
              <div class="flex flex-col gap-1.5 rounded-xl border bg-card p-4">
                <Label for="sticky-{field}">Field {field}</Label>
                <Input id="sticky-{field}" />
              </div>
            {/each}
          </div>
          <FormActions sticky>
            <Button variant="outline">Cancel</Button>
            <Button>Save</Button>
          </FormActions>
        </div>
      </div>
    </Specimen>
  </div>
</Story>
