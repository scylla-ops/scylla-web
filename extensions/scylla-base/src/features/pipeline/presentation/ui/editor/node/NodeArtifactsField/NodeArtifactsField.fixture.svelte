<script lang="ts">
  import type { PipelineNodeEntity } from '@base/features/pipeline/domain/entities/pipeline-node.entity.ts';
  import { createNodeDraft } from '@base/features/pipeline/presentation/ui/editor/node/node-draft.state.svelte.ts';
  import NodeArtifactsField from './NodeArtifactsField.svelte';

  let { artifacts }: { artifacts: string[] } = $props();

  const draft = createNodeDraft({
    // svelte-ignore state_referenced_locally
    node: {
      id: 'build',
      deps: [],
      kind: 'script',
      shell: 'bash',
      script: 'make',
      env: [],
      artifacts,
    } satisfies PipelineNodeEntity,
    onChange: () => {},
    onRename: id => id,
  });
</script>

<NodeArtifactsField {draft} />
