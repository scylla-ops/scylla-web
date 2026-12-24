<script lang="ts">
  import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
  import InfoIcon from '@lucide/svelte/icons/info';
  import Loader2Icon from '@lucide/svelte/icons/loader-2';
  import OctagonXIcon from '@lucide/svelte/icons/octagon-x';
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import { MediaQuery } from 'svelte/reactivity';
  import { Toaster as Sonner, type ToasterProps } from 'svelte-sonner';
  import { currentTheme } from '../../stores/theme.store.ts';
  import { toastPlaceStore } from '../../stores/toast-place.store.ts';
  import { toRune } from '../../stores/to-rune.adapter.svelte.ts';

  let { ...rest }: ToasterProps = $props();

  // On a phone, the bottom of the screen holds the buttons of a dialog and the selection bar.
  const phone = new MediaQuery('(max-width: 639px)');
  const place = toRune(toastPlaceStore);
</script>

<Sonner
  theme={currentTheme()}
  position={phone.current || place().away ? 'top-center' : 'bottom-right'}
  offset={phone.current ? 8 : undefined}
  mobileOffset={8}
  class="toaster group"
  style="--normal-bg: var(--popover); --normal-text: var(--popover-foreground); --normal-border: var(--border); --border-radius: var(--radius);"
  toastOptions={{
    classes: {
      toast:
        'group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg',
      description: 'group-[.toast]:text-muted-foreground',
      actionButton: 'group-[.toast]:bg-primary group-[.toast]:text-primary-foreground',
      cancelButton: 'group-[.toast]:bg-muted group-[.toast]:text-muted-foreground',
    },
  }}
  {...rest}
>
  {#snippet successIcon()}
    <CircleCheckIcon class="size-4" />
  {/snippet}
  {#snippet infoIcon()}
    <InfoIcon class="size-4" />
  {/snippet}
  {#snippet warningIcon()}
    <TriangleAlertIcon class="size-4" />
  {/snippet}
  {#snippet errorIcon()}
    <OctagonXIcon class="size-4" />
  {/snippet}
  {#snippet loadingIcon()}
    <Loader2Icon class="size-4 animate-spin" />
  {/snippet}
</Sonner>
