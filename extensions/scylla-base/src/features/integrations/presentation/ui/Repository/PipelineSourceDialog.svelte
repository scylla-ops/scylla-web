<script lang="ts">
  import TriangleAlertIcon from '@lucide/svelte/icons/triangle-alert';
  import { ConfirmOperationAlertDialog, enter, ListSkeleton } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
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
  /** No file, or a failed load: the text is alone in the box. */
  const noList = $derived(!files?.files.length);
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
      <!-- One height in each state: the dialog keeps its size when the files arrive. The box
        scrolls and has no control: it takes the focus, so that the arrow keys scroll it. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        role="group"
        aria-label={t(messages.files)}
        tabindex="0"
        class="relative h-60 overflow-y-auto rounded-lg border p-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        data-part="source-files"
      >
        {#if !files && !source.filesQuery.isError}
          <ListSkeleton rows={5} rowClass="h-5 w-full first:h-3 first:w-40" />
        {:else}
          <div
            in:enter
            class={cn(
              'flex min-h-full flex-col gap-2',
              noList && 'items-center justify-center text-center',
            )}
          >
            <!-- First: a long list of files does not hide it. -->
            {#if note}
              <p class="text-sm text-muted-foreground">{note}</p>
            {/if}
            <PipelineFileList {files} failed={source.filesQuery.isError} {branch} />
          </div>
        {/if}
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
