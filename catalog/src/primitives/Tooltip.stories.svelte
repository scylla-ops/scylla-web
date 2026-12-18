<script module lang="ts">
  import { Button, Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import { ownFrame } from '../own-frame.ts';
  import Specimen from '../Specimen.svelte';

  /**
   * A short text that names or explains a control. It opens on hover and on focus. It holds text
   * only: for links, use a `HoverCard`.
   */
  const { Story } = defineMeta({
    title: 'Primitives/Tooltip',
    component: Tooltip,
    subcomponents: { TooltipTrigger, TooltipContent },
    parameters: { docs: { story: ownFrame(200) } },
  });
</script>

<Story name="Open" asChild>
  <!-- An open tooltip has a place only when bits-ui knows its trigger: `triggerId` names it. -->
  <div class="flex flex-wrap items-start gap-24 pt-12">
    <Specimen label="with an arrow">
      <Tooltip open triggerId="open-with-arrow">
        <TooltipTrigger id="open-with-arrow">
          {#snippet child({ props })}<Button variant="outline" {...props}>Hover me</Button>{/snippet}
        </TooltipTrigger>
        <TooltipContent>Copy the id</TooltipContent>
      </Tooltip>
    </Specimen>
    <Specimen label="no arrow, below">
      <Tooltip open triggerId="open-below">
        <TooltipTrigger id="open-below">
          {#snippet child({ props })}<Button variant="outline" {...props}>Hover me</Button>{/snippet}
        </TooltipTrigger>
        <TooltipContent arrow={false} side="bottom">Last run: 2 minutes ago</TooltipContent>
      </Tooltip>
    </Specimen>
  </div>
</Story>

<Story name="On hover" asChild>
  <Tooltip>
    <TooltipTrigger>
      {#snippet child({ props })}<Button variant="outline" {...props}>Hover me</Button>{/snippet}
    </TooltipTrigger>
    <TooltipContent>Copy the id</TooltipContent>
  </Tooltip>
</Story>
