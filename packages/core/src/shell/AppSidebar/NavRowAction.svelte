<script lang="ts">
  import PlusIcon from '@lucide/svelte/icons/plus';
  import { Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { cn } from '@scylla/ui/utils';

  interface Props {
    label: string;
    onclick: () => void;
    class?: string;
    'data-part'?: string;
  }

  let { label, onclick, class: className, 'data-part': part }: Props = $props();
</script>

<!-- The "+" at the end of a row, beside the button of the row: a button cannot hold a button. -->
<Tooltip>
  <TooltipTrigger
    class={cn(
      'flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-[opacity,color,background-color] outline-hidden hover:bg-background hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-sidebar-ring motion-reduce:transition-none',
      className,
    )}
    data-part={part}
    {onclick}
  >
    <PlusIcon class="size-3.5" aria-hidden="true" />
    <span class="sr-only">{label}</span>
  </TooltipTrigger>
  <TooltipContent>
    <p>{label}</p>
  </TooltipContent>
</Tooltip>
