<!-- A page that knows the first value of a field, and forgets it from the end of its label. -->
<script lang="ts">
  import ScyllaForm from './ScyllaForm.svelte';
  import { FormItemType, type FormItem, type FormLabelPart } from '../scylla-form.struct.ts';

  type Ids = 'city' | 'street';

  let { isPending = false, errors }: { isPending?: boolean; errors?: { city: string } } = $props();

  let city = $state<string | undefined>('Paris');

  const items: readonly FormItem<Ids>[] = $derived([
    {
      id: 'city',
      type: FormItemType.Input,
      inputType: 'text',
      label: 'City',
      defaultValue: city,
      labelEnd: clear,
    },
    { id: 'street', type: FormItemType.Input, inputType: 'text', label: 'Street' },
  ]);
</script>

{#snippet clear({ value, isPending: pending, restart }: FormLabelPart)}
  <button
    type="button"
    disabled={pending}
    onclick={() => {
      city = undefined;
      restart();
    }}
  >
    Clear {value}
  </button>
{/snippet}

<!-- The page that leaves still has the focus. -->
<a href="/before" {@attach link => link.focus()}>Before</a>
<ScyllaForm {items} {isPending} {errors} autofocus="street" onSubmit={() => {}} buttonLabel="Save" />
