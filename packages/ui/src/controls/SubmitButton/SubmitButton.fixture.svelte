<script lang="ts">
  import SaveIcon from '@lucide/svelte/icons/save';
  import type { ComponentProps } from 'svelte';
  import SubmitButton from './SubmitButton.svelte';

  interface Props extends Omit<ComponentProps<typeof SubmitButton>, 'label'> {
    label?: string;
    onSubmit?: () => void;
    withIcon?: boolean;
  }

  let { onSubmit, withIcon = false, label = 'Save', ...rest }: Props = $props();
</script>

<form
  novalidate
  onsubmit={event => {
    event.preventDefault();
    onSubmit?.();
  }}
>
  <SubmitButton {label} icon={withIcon ? SaveIcon : undefined} {...rest} />
  <button type="button">After</button>
</form>
