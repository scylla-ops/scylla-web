<script module lang="ts">
  import { WidgetHeaderLine } from '@scylla/ui';
  import { defineMeta } from '@storybook/addon-svelte-csf';
  import Specimen from '../Specimen.svelte';

  const ROOMS = [320, 200, 120];

  const { Story } = defineMeta({ title: 'Widget/WidgetHeaderLine', component: WidgetHeaderLine });
</script>

<Story name="Room" asChild>
  <div class="grid gap-8">
    {#each ROOMS as room (room)}
      <Specimen label="{room} px: the title first, then the end, then the text after the title">
        <div style="width: {room}px">
          <WidgetHeaderLine meta="14 days">
            {#snippet lead()}<h3 class="truncate leading-5 font-medium">Success rate</h3>{/snippet}
            {#snippet aside()}<span>2 of 9 online</span>{/snippet}
          </WidgetHeaderLine>
        </div>
      </Specimen>
    {/each}
  </div>
</Story>
