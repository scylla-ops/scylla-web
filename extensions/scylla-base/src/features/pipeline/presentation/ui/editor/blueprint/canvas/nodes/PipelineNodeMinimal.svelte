<script lang="ts">
  import { Handle, Position } from '@xyflow/svelte';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import UnplugIcon from '@lucide/svelte/icons/unplug';
  import { blueprintMessages } from '@base/features/pipeline/presentation/messages/blueprint.messages.ts';
  import {
    MINIMAL_NODE,
    minimalHandleStyle,
    minimalPortLabelStyle,
    minimalPortStyle,
    minimalTileHeight,
  } from '@base/features/pipeline/presentation/presenters/blueprint-geometry.presenter.ts';
  import {
    errorHandleClass,
    handleClass,
    STACKED_HANDLE_ZONE,
  } from '@base/features/pipeline/presentation/presenters/node-summary.presenter.ts';
import type { PipelineNodeViewProps } from './node-appearances.registry.ts';

  let { node, selected, summary, detached }: PipelineNodeViewProps = $props();

  const handle = $derived(handleClass(summary, selected));
  const count = $derived(summary.outputs.length);
</script>

<!--
  A flat square: one colour, the icon's. The label sits under it but inside the node, so
  that xyflow measures it (selection box, fit view). The handles sit on the square's sides; the
  ports spread down its right side, each with its name.
-->
<div class="relative flex flex-col items-center gap-2" style="width: {MINIMAL_NODE.width}px;">
  <div
    class={cn(
      'relative flex items-center justify-center rounded-[18px] border bg-card shadow-[0_1px_2px_rgb(0_0_0/0.05),0_2px_8px_rgb(0_0_0/0.04)] transition-[border-color,box-shadow] duration-150',
      summary.problem && 'border-destructive',
      !summary.problem && selected && cn(summary.tone.border, 'ring-[3px]', summary.tone.ring),
      !summary.problem && !selected && 'border-foreground/12 hover:border-foreground/30',
    )}
    style="width: {MINIMAL_NODE.tile}px; height: {minimalTileHeight(count)}px;"
  >
    <summary.icon class={cn('size-6.5', summary.tone.text)} />
    {#if summary.problem}
      <span
        class="absolute -top-1.5 -right-1.5 flex size-4.5 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground"
        aria-hidden="true"
        data-hint={summary.problem.detail}>!</span
      >
      <span class="sr-only">{summary.problem.detail}</span>
    {/if}
    {#if detached}
      <span
        class="absolute -top-1.5 -left-1.5 flex size-4.5 items-center justify-center rounded-full border border-warning/40 bg-card"
        data-hint={t(blueprintMessages.detachedHint)}
      >
        <UnplugIcon class="size-2.5 text-warning" />
      </span>
      <span class="sr-only">{t(blueprintMessages.detachedHint)}</span>
    {/if}
  </div>
  <div class="w-full text-center">
    <p class="truncate text-[12.5px] font-medium">{node.id}</p>
    <p class="text-[11px] text-muted-foreground">{summary.kind}</p>
  </div>

  <Handle type="target" position={Position.Left} class={handle} style={minimalHandleStyle('left')} />
  {#each summary.outputs as output, index (output.port ?? '')}
    <Handle
      type="source"
      id={output.port}
      position={Position.Right}
      class={cn(output.error ? errorHandleClass : handle, count > 1 && STACKED_HANDLE_ZONE)}
      style={minimalPortStyle(index, count)}
    />
    {#if output.port}
      <span
        class={cn(
          'pointer-events-none absolute -translate-y-1/2 font-mono text-[10px] leading-none',
          output.error ? 'text-destructive' : 'text-muted-foreground',
        )}
        style={minimalPortLabelStyle(index, count)}
      >
        {output.port}
      </span>
    {/if}
  {/each}
</div>
