<script lang="ts">
  import { Redirect } from '@scylla/core-sdk';
  import { PageFrame } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { Card, Tabs, TabsContent } from '@scylla/ui/primitives';
  import { createCanvasCurtain } from '@base/features/pipeline/presentation/ui/editor/blueprint/canvas/CanvasCurtain/canvas-curtain.state.svelte.ts';
  import CanvasCurtain from '@base/features/pipeline/presentation/ui/editor/blueprint/canvas/CanvasCurtain/CanvasCurtain.svelte';
  import PipelineBlueprint from '@base/features/pipeline/presentation/ui/editor/blueprint/PipelineBlueprint.svelte';
  import { pipelineMessages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';
  import { createFilePipeline } from './file-pipeline.state.svelte.ts';
  import FileNotice from './FileNotice.svelte';
  import FilePanel from './FilePanel.svelte';
  import FilePipelineHeader from './FilePipelineHeader.svelte';
  import FileTextView from './FileTextView.svelte';

  interface Props {
    projectId?: string;
    pipelineId?: string;
  }

  let { projectId, pipelineId }: Props = $props();

  const view = createFilePipeline({
    pipelineId: () => pipelineId ?? '',
    projectId: () => projectId ?? '',
  });

  let canvasReady = $state(false);
  const curtain = createCanvasCurtain({
    ready: () => !view.missing && canvasReady,
    failed: () => view.missing === 'failed' || view.missing === 'offline',
  });
</script>

{#if view.fromEditor}
  <Redirect to="../../edit/{pipelineId}" />
{:else}
  <!-- The page of the editor, read only: the graph and the text come from the file of the repository. -->
  <PageFrame fill>
    <h1 class="sr-only">{view.name || t(pipelineMessages.pipeline)}</h1>
    <Tabs
      value={view.tab}
      onValueChange={tab => view.selectTab(tab)}
      class="flex min-h-0 flex-1 flex-col gap-4"
    >
      <FilePipelineHeader {view} />

      <TabsContent value="scripting" class="min-h-0 flex-1 overflow-hidden">
        {#if view.file}
          <FileTextView file={view.file} />
        {/if}
      </TabsContent>

      <TabsContent value="blueprint" class="min-h-0 flex-1">
        <Card
          class="relative h-full overflow-hidden bg-card p-0"
          aria-busy={!curtain.revealed && !curtain.failed}
        >
          {#if !view.missing}
            <div class="h-full" inert={!curtain.revealed}>
              <PipelineBlueprint
                nodes={view.nodes}
                pipelineName={view.name}
                {projectId}
                {pipelineId}
                onNodesChange={() => {}}
                savedLayout={view.savedLayout}
                places={view.places}
                locked
                dimmed={view.stale}
                onReady={() => (canvasReady = true)}
              >
                {#snippet notice()}
                  <FileNotice {view} />
                {/snippet}
                {#snippet sidePanel(blueprint)}
                  <FilePanel
                    {view}
                    {blueprint}
                    pipelineId={pipelineId ?? ''}
                    projectId={projectId ?? ''}
                  />
                {/snippet}
              </PipelineBlueprint>
            </div>
          {/if}
          <CanvasCurtain
            {curtain}
            offline={view.missing === 'offline'}
            message={view.missingReason}
            onRetry={() => view.retry()}
          />
        </Card>
      </TabsContent>
    </Tabs>
  </PageFrame>
{/if}
