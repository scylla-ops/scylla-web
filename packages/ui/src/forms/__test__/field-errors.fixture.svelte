<!-- A form with its own fields: a name and a group of choices. -->
<script lang="ts">
  import { createFieldErrors } from '../field-errors.state.svelte.ts';
  import FieldMessage from '../FieldMessage/FieldMessage.svelte';

  interface Props {
    onSend: () => void;
  }

  let { onSend }: Props = $props();

  let name = $state('');
  let color = $state('');
  let form = $state<HTMLFormElement | null>(null);

  const errors = createFieldErrors<'name' | 'color'>(() => ({
    name: name.trim() === '' && { id: 'name', message: 'Type a name.' },
    color: color === '' && { id: 'color', message: 'Choose a color.' },
  }));
</script>

<form
  novalidate
  bind:this={form}
  onsubmit={event => {
    event.preventDefault();
    if (errors.check(form)) onSend();
  }}
>
  <div>
    <input
      aria-label="Name"
      bind:value={name}
      aria-invalid={errors.errorOf('name') ? 'true' : undefined}
      aria-describedby="name-error"
    />
    <FieldMessage id="name-error" message={errors.errorOf('name')} />
  </div>
  <div role="group" aria-label="Color" data-invalid={errors.errorOf('color') ? 'true' : undefined}>
    <button type="button" tabindex="-1" onclick={() => (color = 'red')}>Red</button>
    <button type="button" onclick={() => (color = 'blue')}>Blue</button>
  </div>
  <FieldMessage message={errors.errorOf('color')} />
  <button>Send</button>
  <button type="button" onclick={errors.reset}>Reset</button>
</form>
