<script lang="ts">
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import { ConfirmOperationAlertDialog, enter, ListSkeleton } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { pipelineSourceMessages as messages } from '@base/features/integrations/presentation/messages/pipeline-source.messages.ts';
  import { repositoryMessages } from '@base/features/integrations/presentation/messages/repository.messages.ts';
  import { hasBlockingIssues } from '@base/features/integrations/presentation/presenters/pipeline-files.presenter.ts';
  import PipelineFileList from './PipelineFileList.svelte';
  import type { PipelineSourceState } from './pipeline-source.state.svelte.ts';

  interface Props {
    source: PipelineSourceState;
    /** The default branch. */
    branch: string;
  }

  let { source, branch }: Props = $props();

  const toFiles = $derived(source.target === 'file');
  const files = $derived(source.filesQuery.data);
  const note = $derived.by(() => {
    if (!toFiles || !files) return '';
    if (files.files.length === 0) return t(messages.toFilesEmpty);
    return hasBlockingIssues(files) ? t(messages.toFilesErrors) : '';
  });
</script>

<!-- The state owns `open`: the dialog stays open and disabled until the move settles. -->
<ConfirmOperationAlertDialog
  open={source.open}
  onOpenChange={open => {
    if (!open) source.cancel();
  }}
  title={t(toFiles ? messages.toFilesTitle : messages.toEditorTitle)}
  description={toFiles ? t(messages.toFilesBody(branch)) : t(messages.toEditorBody)}
  variant="default"
  cancelLabel={t(repositoryMessages.cancel)}
  continueLabel={t(toFiles ? messages.useFiles : messages.useEditor)}
  onContinue={source.confirm}
  isLoading={source.pending}
  continueDisabled={toFiles && source.filesQuery.isPending}
>
  {#snippet body()}
    {#if toFiles}
      <!-- One height in each state: the dialog keeps its size when the files arrive. -->
      <div class="rounded-lg border p-3">
        <div class="relative -m-1 h-26 overflow-y-auto p-1" data-part="source-files">
          {#if !files && !source.filesQuery.isError}
            <ListSkeleton rows={3} rowClass="h-4 w-full first:h-3 first:w-40" />
          {:else}
            <div in:enter class="flex flex-col gap-2">
              <!-- First: a long list of files does not hide it. -->
              {#if note}
                <p class="text-sm text-muted-foreground">{note}</p>
              {/if}
              <PipelineFileList {files} failed={source.filesQuery.isError} {branch} />
            </div>
          {/if}
        </div>
      </div>
    {/if}
    {#if source.error}
      <p role="alert" class="flex items-center gap-2 text-sm">
        <TriangleAlertIcon class="size-4 shrink-0 text-warning" aria-hidden="true" />
        {source.error}
      </p>
    {/if}
  {/snippet}
</ConfirmOperationAlertDialog>
