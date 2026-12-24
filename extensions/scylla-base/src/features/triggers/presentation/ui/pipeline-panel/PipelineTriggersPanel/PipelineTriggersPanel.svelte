<script lang="ts">
  import ArrowRightIcon from '@lucide/svelte/icons/arrow-right';
  import PlusIcon from '@lucide/svelte/icons/plus';
  import { ConfirmOperationAlertDialog, ErrorState } from '@scylla/ui';
  import {
    Button,
    buttonVariants,
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    Skeleton,
  } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import {
    GitEventsDialog,
    GitEventsNote,
    type PipelineStartPanelContext,
  } from '@base/features/pipeline';
  import type { TriggerEntity } from '@base/features/triggers/domain/entities/trigger.entity.ts';
  import { triggerPanelMessages } from '@base/features/triggers/presentation/messages/trigger-panel.messages.ts';
  import { triggersMessages } from '@base/features/triggers/presentation/messages/triggers.messages.ts';
  import { freeTriggerName } from '@base/features/triggers/presentation/presenters/trigger-panel.presenter.ts';
  import { triggerKindLabel } from '@base/features/triggers/presentation/presenters/trigger-source.presenter.ts';
  import { KIND_ICONS } from '@base/features/triggers/presentation/ui/trigger-kind-icons.registry.ts';
  import { createPipelineTriggersPanel } from './pipeline-triggers-panel.state.svelte.ts';
  import ScheduleQuickForm from './ScheduleQuickForm.svelte';
  import TriggerPanelRow from './TriggerPanelRow.svelte';

  interface Props {
    context: PipelineStartPanelContext;
  }

  let { context }: Props = $props();

  const panel = createPipelineTriggersPanel(() => context);

  const FOOT_BUTTON_CLASS = 'h-auto min-h-7 max-w-full py-0.75 text-left whitespace-normal';
</script>

{#snippet group(title: string)}
  <h3 class="px-2 pt-3 pb-1 text-xs text-muted-foreground">
    {title}
  </h3>
{/snippet}

{#snippet rows(triggers: TriggerEntity[])}
  <ul class="flex flex-col">
    {#each triggers as trigger (trigger.id)}
      <TriggerPanelRow
        {trigger}
        provider={panel.provider}
        onToggle={enabled => panel.setEnabled(trigger, enabled)}
        onEdit={() => panel.edit(trigger)}
        onDelete={() => panel.askDelete(trigger)}
      />
    {/each}
  </ul>
{/snippet}

<!-- The body of the panel of the start node, under its title: the triggers of the pipeline. -->
<div class="flex min-h-0 flex-1 flex-col">
  <div class="relative min-h-0 flex-1 overflow-y-auto px-2 pb-2">
    {#if panel.isLoading}
      <div class="flex flex-col gap-2 p-2">
        <Skeleton class="h-14 w-full rounded-lg" />
        <Skeleton class="h-14 w-full rounded-lg" />
      </div>
    {:else if panel.failure}
      <ErrorState size="compact" {...panel.failure} />
    {:else}
      {#if panel.showGitNote}
        <div class="px-2 pt-2">
          <GitEventsNote gitEvents={panel.gitEvents} />
        </div>
      {/if}
      {#if panel.fromFile.length > 0}
        {@render group(t(triggerPanelMessages.fromFile))}
        {@render rows(panel.fromFile)}
      {/if}
      {#if panel.isFile}
        {@render group(t(triggerPanelMessages.storedInScylla))}
      {/if}
      {#if panel.stored.length > 0}
        {@render rows(panel.stored)}
      {:else if !panel.adding}
        <p class="px-2 py-2 text-xs text-muted-foreground">
          {panel.triggers.length > 0
            ? t(triggerPanelMessages.noStoredTrigger)
            : t(triggerPanelMessages.noTrigger)}
        </p>
      {/if}
      {#if panel.adding}
        <ScheduleQuickForm
          pipelineId={context.pipelineId}
          defaultName={freeTriggerName(t(triggersMessages.kindSchedule), panel.triggers)}
          onClose={() => panel.closeForm()}
          onFullEditor={() => panel.toFullEditor()}
        />
      {/if}
    {/if}
  </div>

  <!-- The panel is 190 px wide in a small window: the second button goes under the first, and a
       label that is wider than the panel takes two lines. Nothing is cut, nor a focus ring. -->
  <footer class="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3">
    <DropdownMenu>
      <DropdownMenuTrigger
        class={cn(buttonVariants({ variant: 'outline', size: 'sm' }), FOOT_BUTTON_CLASS)}
        disabled={panel.adding || panel.isLoading}
      >
        <PlusIcon aria-hidden="true" />
        {t(triggerPanelMessages.addTrigger)}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" class="w-56">
        {#each panel.kinds as kind (kind)}
          {@const Icon = KIND_ICONS[kind]}
          <DropdownMenuItem
            disabled={panel.gitOff && panel.isGitKind(kind)}
            onSelect={() => panel.add(kind)}
          >
            <Icon class="mr-2 size-4" aria-hidden="true" />
            {triggerKindLabel(kind, panel.provider)}
          </DropdownMenuItem>
        {/each}
        {#if panel.gitOff}
          <div class="flex flex-col items-start gap-1 px-2 pt-1 pb-1.5">
            <p class="text-xs text-muted-foreground">{t(triggersMessages.gitNotAllowed)}</p>
            {#if panel.gitEvents.canManage}
              <Button
                type="button"
                variant="link"
                size="xs"
                class="px-0"
                onclick={() => panel.gitEvents.ask('allow')}
              >
                {t(triggersMessages.allowGitEvents)}
                <ArrowRightIcon aria-hidden="true" />
              </Button>
            {/if}
          </div>
        {/if}
      </DropdownMenuContent>
    </DropdownMenu>
    <Button type="button" variant="ghost" size="sm" class={FOOT_BUTTON_CLASS} onclick={() => panel.toList()}>
      {t(triggerPanelMessages.triggersPage)}
      <ArrowRightIcon aria-hidden="true" />
    </Button>
  </footer>
</div>

<GitEventsDialog gitEvents={panel.gitEvents} />

<ConfirmOperationAlertDialog
  open={panel.deleting !== null}
  onOpenChange={open => {
    if (!open) panel.cancelDelete();
  }}
  title={t(triggersMessages.deleteTitle(panel.deletingShown?.name ?? ''))}
  continueLabel={t(triggersMessages.delete)}
  onContinue={() => panel.confirmDelete()}
/>
