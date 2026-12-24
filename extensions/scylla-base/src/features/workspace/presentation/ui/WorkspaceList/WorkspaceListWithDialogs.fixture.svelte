<script lang="ts">
  import { createDialogTarget } from '@scylla/ui/state';
  import type { WorkspaceEntity } from '@base/features/workspace/domain/entities/workspace.entity.ts';
  import WorkspaceRowDialogs from '../WorkspaceRowDialogs/WorkspaceRowDialogs.svelte';
  import WorkspaceList from './WorkspaceList.svelte';

  const editing = createDialogTarget<WorkspaceEntity>();
  const deleting = createDialogTarget<WorkspaceEntity>();
</script>

<!-- The list with the dialogs of its rows, as the selector of the shell shows them, with no menu. -->
<WorkspaceList onEdit={editing.open} onDelete={deleting.open} />
<WorkspaceRowDialogs {editing} {deleting} />
