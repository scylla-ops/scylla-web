<script lang="ts">
  import ZapIcon from '@lucide/svelte/icons/zap';
  import { ErrorState, SecretRevealDialog } from '@scylla/ui';
  import { Skeleton } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import type { CreatedTrigger } from '@base/features/triggers/domain/entities/trigger.entity.ts';
  import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';
  import { GitEventsDialog } from '@base/features/pipeline';
  import TriggerForm from '../TriggerForm.svelte';
  import { createTriggerEditorView } from './trigger-editor-view.state.svelte.ts';

  interface Props {
    projectId: string;
    pipelineId: string;
    /** Absent when creating. */
    triggerId?: string;
  }

  let { projectId, pipelineId, triggerId }: Props = $props();

  const editor = createTriggerEditorView(
    () => projectId,
    () => pipelineId,
    () => triggerId,
  );

  /** Held only while the dialog shows it. */
  let revealed = $state<{ name: string; secret: string } | null>(null);

  const handleSaved = (created?: CreatedTrigger) => {
    // Returned only once: reveal it now, and leave when it is closed.
    if (created?.webhookSecret) {
      revealed = { name: created.trigger.name, secret: created.webhookSecret };
      return;
    }
    editor.leave();
  };

  const closeSecret = () => {
    revealed = null;
    editor.leave();
  };
</script>

<div class="flex h-full min-h-0 w-full flex-col gap-6">
  <header class="flex shrink-0 items-start gap-3">
    <div class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
      <ZapIcon class="size-5 text-primary" />
    </div>
    <div class="flex min-w-0 flex-col gap-1">
      <h1>
        {editor.isEdit ? t(triggersMessages.editTrigger) : t(triggersMessages.newTrigger)}
      </h1>
      <p class="text-sm text-muted-foreground">{t(triggersMessages.formDescription)}</p>
    </div>
  </header>

  {#if editor.isLoading}
    <!-- The form that loads: its two columns of sections (a title, a hint, then fields with a label
      and a box), then its buttons at the bottom. The sections have no frame, as the real ones. -->
    <div
      class="flex min-h-0 flex-1 flex-col gap-3"
      role="status"
      aria-busy="true"
      aria-label={t(triggersMessages.loading)}
    >
      <div class="min-h-0 flex-1 overflow-hidden">
        <div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
          {#each [2, 3] as fields, column (column)}
            <div data-part="trigger-skeleton-section" class="flex flex-col gap-5">
              <div class="flex flex-col gap-1">
                <div class="flex h-6 items-center"><Skeleton class="h-4 w-28" /></div>
                <div class="flex h-5 items-center"><Skeleton class="h-3.5 w-64 max-w-full" /></div>
              </div>
              <div class="flex flex-col gap-4">
                {#each Array.from({ length: fields }) as _, index (index)}
                  <div data-part="trigger-skeleton-field" class="flex flex-col gap-1.5">
                    <div class="flex h-5 items-center"><Skeleton class="h-3.5 w-20" /></div>
                    <Skeleton class="h-8 w-full rounded-lg" />
                  </div>
                {/each}
              </div>
            </div>
          {/each}
        </div>
      </div>
      <!-- As the footer of the form: the buttons are one below the other under 640 px. -->
      <div
        class="skeleton-frame flex shrink-0 flex-col-reverse gap-2 border-t pt-3 sm:flex-row sm:justify-end"
      >
        <Skeleton class="h-8 w-full sm:w-24" />
        <Skeleton class="h-8 w-full sm:w-24" />
      </div>
    </div>
  {:else if editor.failure}
    <ErrorState {...editor.failure} />
  {:else if editor.isUnavailable}
    <ErrorState message={t(triggersMessages.triggerNotFound)} />
  {:else if editor.isFromFile}
    <ErrorState message={t(triggersMessages.fileTriggerReadOnly)} />
  {:else}
    <TriggerForm
      {pipelineId}
      trigger={editor.trigger ?? undefined}
      link={editor.link}
      isFilePipeline={editor.isFilePipeline}
      initialKind={editor.initialKind}
      gitEvents={editor.gitEvents}
      onCancel={editor.leave}
      onSaved={handleSaved}
      onLinkRepository={editor.toRepository}
    />
  {/if}

  <GitEventsDialog gitEvents={editor.gitEvents} />

  {#if revealed}
    <SecretRevealDialog
      open
      title={t(triggersMessages.webhookSecretOf(revealed.name))}
      description={t(triggersMessages.copySecretOnce)}
      secret={revealed.secret}
      secretLabel="Secret"
      revealedNote={t(triggersMessages.addSigningSecret)}
      onClose={closeSecret}
    />
  {/if}
</div>
