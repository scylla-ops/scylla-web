<script lang="ts">
  import ScyllaDialog from './ScyllaDialog.svelte';
  import ScreenStackOpener from '../../layout/ScreenStack/ScreenStackOpener.fixture.svelte';
  import { DialogFooter } from '../../primitives/index.ts';

  let { stable }: { stable?: number } = $props();

  let open = $state(true);
</script>

<ScyllaDialog {open} onOpenChange={next => (open = next)} screens {stable} title="Add an app">
  <ScreenStackOpener />
  <DialogFooter>
    <button type="button">Next</button>
  </DialogFooter>
</ScyllaDialog>
