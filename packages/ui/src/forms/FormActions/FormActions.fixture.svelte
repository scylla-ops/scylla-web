<script lang="ts">
  import { Button } from '../../primitives/index.ts';
  import FormActions from './FormActions.svelte';

  let { sticky = false }: { sticky?: boolean } = $props();
</script>

<FormActions {sticky}>
  <Button variant="outline">Cancel</Button>
  <Button type="submit">Save</Button>
</FormActions>
