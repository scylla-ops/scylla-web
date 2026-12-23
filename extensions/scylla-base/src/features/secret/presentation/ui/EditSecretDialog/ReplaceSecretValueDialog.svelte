<script lang="ts">
  import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
  import { ConfirmOperationAlertDialog, enter, ListSkeleton } from '@scylla/ui';
  import { Permission, can } from '@platform/authz';
  import { createQuery } from '@scylla/core-sdk';
  import { secretQueries } from '@base/features/secret/presentation/secret.queries.ts';
  import { t } from '@scylla/ui/i18n';
  import { editSecretMessages as messages } from '@base/features/secret/presentation/messages/edit-secret.messages.ts';

  interface Props {
    open: boolean;
    projectId: string;
    secretName: string;
    onCancel: () => void;
    onConfirm: () => void;
  }

  let { open, projectId, secretName, onCancel, onConfirm }: Props = $props();

  const canList = $derived(can(Permission.LIST_PIPELINES_BY_PROJECT, { projectId }));
  const usageQuery = createQuery(() => secretQueries.usage(projectId, secretName, open && canList));
  const pipelines = $derived(usageQuery.data?.pipelines ?? []);
  const more = $derived(Math.max(0, (usageQuery.data?.totalCount ?? 0) - pipelines.length));
</script>

<ConfirmOperationAlertDialog
  {open}
  onOpenChange={next => {
    if (!next) onCancel();
  }}
  title={t(messages.replaceTitle(secretName))}
  description={t(messages.valueLost)}
  cancelLabel={t(messages.cancel)}
  continueLabel={t(messages.replaceValue)}
  onContinue={onConfirm}
>
  {#snippet body()}
    <div class="flex flex-col gap-3 text-sm">
      <p>{t(messages.nextRun)}</p>
      <!-- One height in each state: the dialog keeps its size when the pipelines arrive. The box
        scrolls and has no control: it takes the focus, so that the arrow keys scroll it. -->
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <div
        role="group"
        aria-label={t(messages.usedBy)}
        tabindex="0"
        class="relative h-24 overflow-y-auto rounded-lg bg-muted/60 px-4 py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        data-part="secret-usage"
      >
        {#if !canList}
          <p class="text-muted-foreground">{t(messages.usageDenied)}</p>
        {:else if usageQuery.isError}
          <!-- The tone is on the icon: a red text has too little contrast on this box. -->
          <p in:enter class="flex gap-2">
            <CircleAlertIcon class="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
            <span class="min-w-0">{t(messages.usageFailed)}</span>
          </p>
        {:else if usageQuery.data}
          <div in:enter>
            {#if pipelines.length === 0}
              <p class="text-muted-foreground">{t(messages.noPipeline)}</p>
            {:else}
              <ul aria-label={t(messages.usedBy)} class="list-disc pl-4">
                {#each pipelines as pipeline (pipeline.id)}
                  <li>{pipeline.name}</li>
                {/each}
              </ul>
              {#if more > 0}
                <p class="text-muted-foreground">{t(messages.andMore(more))}</p>
              {/if}
            {/if}
          </div>
        {:else if usageQuery.isLoading}
          <ListSkeleton rows={2} rowClass="my-0.5 h-4 w-2/3" class="gap-0" />
        {/if}
      </div>
    </div>
  {/snippet}
</ConfirmOperationAlertDialog>
