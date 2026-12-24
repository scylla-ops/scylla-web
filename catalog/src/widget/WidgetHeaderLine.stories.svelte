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
    <Specimen label="A control always shows: a long title is cut">
      <div style="width: 200px">
        <WidgetHeaderLine meta="14 days">
          {#snippet lead()}<h3 class="truncate leading-5 font-medium">Build and deploy the production site</h3>{/snippet}
          {#snippet action()}<button type="button">Run</button>{/snippet}
        </WidgetHeaderLine>
      </div>
    </Specimen>
  </div>
</Story>
