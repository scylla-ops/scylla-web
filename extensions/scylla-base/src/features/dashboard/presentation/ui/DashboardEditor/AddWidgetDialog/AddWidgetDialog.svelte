<script lang="ts">
  import CheckIcon from '@lucide/svelte/icons/check';
  import { ScyllaDialog } from '@scylla/ui';
  import { DialogHeader, DialogTitle } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import type {
    LayoutSize,
    WidgetData,
  } from '@base/features/dashboard/domain/structs/dashboard-layout.struct.ts';
  import { editorMessages as messages } from '@base/features/dashboard/presentation/messages/editor.messages.ts';
  import type { WidgetKind } from '@base/features/dashboard/presentation/presenters/widget-catalog.presenter.ts';
  import type { DashboardPeriodState } from '@base/features/dashboard/presentation/ui/dashboard-period.state.svelte.ts';
  import type { DashboardWidgets } from '@base/features/dashboard/presentation/ui/widgets/dashboard-widgets.state.svelte.ts';
  import AddWidgetForm from './AddWidgetForm.svelte';

  interface Props {
    open: boolean;
    /** The kind to open on. `undefined` during the exit motion: the form keeps its own. */
    kind: WidgetKind | undefined;
    widgets: DashboardWidgets;
    period: DashboardPeriodState;
    onAdd: (data: WidgetData, size: LayoutSize, target?: string) => void;
    onClose: () => void;
  }

  let { open, kind, widgets, period, onAdd, onClose }: Props = $props();

  const STEPS = [messages.stepKind, messages.stepSize, messages.stepData];
</script>

<!-- The header of each dialog: the title centered on a phone, on the left from 640 px up. The card
     has no padding, so the header keeps the text 16 px clear of the close button on its own. -->
{#snippet header()}
  <DialogHeader
    class="shrink-0 gap-4 space-y-0 border-b border-border px-14 py-5 sm:flex-row sm:items-center sm:pl-6"
  >
    <DialogTitle>{t(messages.addWidget)}</DialogTitle>
    <ol class="ml-auto hidden items-center gap-2 text-xs sm:flex">
      {#each STEPS as step, index (index)}
        <li class="flex items-center gap-2">
          {#if index > 0}<span class="h-px w-4 bg-border" aria-hidden="true"></span>{/if}
          <span
            class={cn(
              'flex size-5 items-center justify-center rounded-full text-[10px]',
              index === 0 ? 'bg-primary/15 text-primary' : index === 1 ? 'bg-foreground text-background' : 'bg-muted',
            )}
          >
            {#if index === 0}<CheckIcon class="size-3" aria-hidden="true" />{:else}{index + 1}{/if}
          </span>
          <span class={index === 1 ? 'font-medium' : 'text-muted-foreground'}>{t(step)}</span>
        </li>
      {/each}
    </ol>
  </DialogHeader>
{/snippet}

<!-- A work surface of panes, flush to the edges. The owner keeps it mounted and drives `open`: the
     exit motion plays, and the form starts again at each opening. The footer is the last child of
     the column: it is not sticky (`bottom-0`, `mb-0`) and keeps its own padding. -->
<ScyllaDialog
  {open}
  onOpenChange={next => !next && onClose()}
  {header}
  size="4xl"
  class="flex h-[min(780px,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0 [&_[data-slot=dialog-footer]]:bottom-0 [&_[data-slot=dialog-footer]]:mb-0 [&_[data-slot=dialog-footer]]:pt-3 [&_[data-slot=dialog-footer]]:pb-3"
>
  <AddWidgetForm {kind} {widgets} {period} {onAdd} {onClose} />
</ScyllaDialog>
