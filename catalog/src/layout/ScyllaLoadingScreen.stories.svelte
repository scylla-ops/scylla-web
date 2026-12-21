<script module lang="ts">
  import { ScyllaLoadingScreen } from '@scylla/ui';
  import { defineMeta } from '@storybook/addon-svelte-csf';

  /**
   * The screen that shows while the app starts: the logo that fades in and turns.
   */
  const { Story } = defineMeta({
    title: 'Layout/ScyllaLoadingScreen',
    component: ScyllaLoadingScreen,
    parameters: { layout: 'fullscreen' },
  });
</script>

<Story name="After 300 ms" asChild>
  <div class="h-screen"><ScyllaLoadingScreen /></div>
</Story>
