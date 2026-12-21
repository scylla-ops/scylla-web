<script lang="ts">
  import CheckIcon from '@lucide/svelte/icons/check';
  import { ScyllaDialog } from '@scylla/ui';
  import { DialogTitle } from '@scylla/ui/primitives';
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

{#snippet header()}
  <header class="flex shrink-0 items-center gap-4 border-b border-border px-6 py-5 pr-14">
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
  </header>
{/snippet}

<!-- A work surface of panes, flush to the edges. The owner keeps it mounted and drives `open`: the
     exit motion plays, and the form starts again at each opening. -->
<ScyllaDialog
  {open}
  onOpenChange={next => !next && onClose()}
  {header}
  size="4xl"
  class="flex h-[min(780px,calc(100dvh-2rem))] flex-col gap-0 overflow-hidden p-0"
>
  <AddWidgetForm {kind} {widgets} {period} {onAdd} {onClose} />
</ScyllaDialog>
