<!-- A real footer snippet: `createRawSnippet` renders once and cannot follow the form. -->
<script lang="ts">
  import SubmitButton from '../../controls/SubmitButton/SubmitButton.svelte';
  import ScyllaForm from './ScyllaForm.svelte';
  import { FormItemType, type FormItem, type FormValues } from '../scylla-form.struct.ts';

  type Ids = 'username';

  interface Props {
    onSubmit?: (values: FormValues<Ids>) => void;
    isPending?: boolean;
    extraValid?: boolean;
  }

  let { onSubmit = () => {}, isPending = false, extraValid = true }: Props = $props();

  const items: readonly FormItem<Ids>[] = [
    { id: 'username', type: FormItemType.Input, inputType: 'text', label: 'Username' },
  ];
</script>

<ScyllaForm {items} {onSubmit} {isPending} {extraValid}>
  {#snippet trailing({ submitted })}
    <label for="terms">Terms</label>
    <input id="terms" type="checkbox" aria-invalid={submitted && !extraValid ? 'true' : undefined} />
  {/snippet}
  {#snippet footer({ submitted, isPending: pending })}
    <SubmitButton label={submitted ? 'Try again' : 'Save'} {pending} />
  {/snippet}
</ScyllaForm>
