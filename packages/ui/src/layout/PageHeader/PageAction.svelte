<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import { MediaQuery } from 'svelte/reactivity';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import type { LucideIcon } from '../../icon.ts';
  import type { ButtonVariant } from '../../primitives/index.ts';
  import { cn } from '../../utils/index.ts';
  // Not the group barrel: it would import this file back.
  import GatedButton from '../../controls/GatedButton/GatedButton.svelte';

  type Props = Omit<HTMLButtonAttributes, 'children'> & {
    label: string;
    /** Before the label. On a phone it stands alone, a plus by default. */
    icon?: LucideIcon;
    allowed?: boolean;
    deniedReason?: string;
    variant?: ButtonVariant;
  };

  let { label, icon: Icon, class: className, ...rest }: Props = $props();

  const phone = new MediaQuery('(max-width: 639px)');
  const PhoneIcon = $derived(Icon ?? PlusIcon);
</script>

<!-- The main action of a page, in `pinned` of `PageHeader`. -->
<GatedButton
  {...rest}
  size={phone.current ? 'icon' : 'default'}
  class={cn(phone.current && 'size-11', className)}
>
  {#if phone.current}
    <PhoneIcon class="size-5" />
    <span class="sr-only">{label}</span>
  {:else}
    {#if Icon}<Icon />{/if}
    {label}
  {/if}
</GatedButton>
