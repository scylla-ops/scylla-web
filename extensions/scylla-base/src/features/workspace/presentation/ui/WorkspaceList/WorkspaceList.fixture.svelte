<script lang="ts">
  import WorkspaceList from './WorkspaceList.svelte';
  import WorkspaceTestRow from './WorkspaceTestRow.fixture.svelte';
</script>

<WorkspaceList row={WorkspaceTestRow} onEdit={() => undefined} onDelete={() => undefined} />
