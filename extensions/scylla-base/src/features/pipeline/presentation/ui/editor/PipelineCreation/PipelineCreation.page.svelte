<script lang="ts">
  import { createMutation } from '@scylla/core-sdk';
  import { ConfirmOperationAlertDialog, PageFrame } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { pipelineMutations } from '@base/features/pipeline/presentation/pipeline.queries.ts';
  import PipelineEditor from '../PipelineEditor.svelte';
  import { pipelineMessages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';
  import { starterMessages } from '@base/features/pipeline/presentation/messages/starter.messages.ts';
  import { createPipelineCreation } from './pipeline-creation.state.svelte.ts';

  interface Props {
    projectId?: string;
  }

  let { projectId }: Props = $props();

  const createPipeline = createMutation(() => pipelineMutations.create());
  const creation = createPipelineCreation(() => projectId);

  /** Sent with the creation: the first job of the pipeline already asks them. */
  let runnerLabels = $state<string[]>([]);

  /** The pipeline that Create made, for the page after it. */
  const created = { id: '', name: '' };
</script>

{#if !projectId}
  <p>{t(pipelineMessages.selectProjectFirst)}</p>
{:else}
  <PageFrame fill data-tour="pipeline-editor">
    <h1 class="sr-only">{t(pipelineMessages.newPipeline)}</h1>
    <!-- A new starter is a new draft: the editor starts again from its nodes, in one frame. -->
    {#key creation.starter}
      <PipelineEditor
        mode="create"
        submitLabel={t(pipelineMessages.create)}
        {projectId}
        initialScript={creation.initialScript}
        {runnerLabels}
        onRunnerLabelsChange={labels => (runnerLabels = labels)}
        starter={{ current: creation.starter, onPick: creation.pick }}
        onSubmit={(values, done) =>
          createPipeline.mutate(
            { projectId, ...values, runnerLabels },
            {
              onSuccess: ({ id }) => {
                Object.assign(created, { id, name: values.name });
                done();
              },
            },
          )}
        onSaved={() => creation.leave(created)}
        isSubmitPending={createPipeline.isPending}
        submitError={createPipeline.error}
      />
    {/key}
  </PageFrame>

  <ConfirmOperationAlertDialog
    open={creation.pending !== undefined}
    onOpenChange={open => {
      if (!open) creation.cancel();
    }}
    onContinue={() => creation.confirm()}
    title={t(starterMessages.replaceTitle)}
    description={t(starterMessages.replaceBody)}
    continueLabel={t(starterMessages.replace)}
  />
{/if}
