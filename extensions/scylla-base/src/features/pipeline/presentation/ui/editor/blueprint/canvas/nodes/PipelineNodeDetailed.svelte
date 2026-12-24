<script lang="ts">
  import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
  import FolderIcon from '@lucide/svelte/icons/folder';
  import LockIcon from '@lucide/svelte/icons/lock';
  import UnplugIcon from '@lucide/svelte/icons/unplug';
  import { Handle, Position } from '@xyflow/svelte';
  import { t } from '@scylla/ui/i18n';
  import { cn } from '@scylla/ui/utils';
  import { blueprintMessages } from '@base/features/pipeline/presentation/messages/blueprint.messages.ts';
  import {
    DETAILED_NODE,
    PORT_ROW_HEIGHT,
  } from '@base/features/pipeline/presentation/presenters/blueprint-geometry.presenter.ts';
  import {
    errorHandleClass,
    handleClass,
    STACKED_HANDLE_ZONE,
  } from '@base/features/pipeline/presentation/presenters/node-summary.presenter.ts';
import type { PipelineNodeViewProps } from './node-appearances.registry.ts';

  let { node, selected, summary, detached }: PipelineNodeViewProps = $props();

  const handle = $derived(handleClass(summary, selected));
</script>

<!--
  A card: the icon of the kind on the left, the id on the right, what it runs below. A switch has a
  row for each port, its handle on the right side; a node that runs a step can add its error output.
-->
<div
  class={cn(
    'rounded-[10px] border bg-card p-3 shadow-xs transition-[border-color,box-shadow] duration-150',
    summary.problem && 'border-destructive',
    !summary.problem && selected && cn(summary.tone.border, 'ring-[3px]', summary.tone.ring),
    !summary.problem && !selected && 'hover:border-input',
  )}
  style="width: {DETAILED_NODE.width}px;"
>
  <Handle type="target" position={Position.Left} class={handle} />

  <div class="flex items-center gap-2.5">
    <span
      class={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-lg',
        summary.tone.tile,
        summary.tone.text,
      )}
    >
      <summary.icon class="size-4" />
    </span>
    <div class="min-w-0 flex-1">
      <p class="truncate text-[13px] leading-tight font-semibold">{node.id}</p>
      <p class="text-[11px] text-muted-foreground">{summary.kind}</p>
    </div>
  </div>

  {#if summary.problem}
    <p
      class="mt-2 flex items-center gap-1.5 rounded-md bg-destructive-subtle px-2 py-1 text-[11.5px] text-destructive"
      data-hint={summary.problem.detail}
    >
      <CircleAlertIcon class="size-3.5 shrink-0" />
      {summary.problem.label}
      {#if summary.problem.detail !== summary.problem.label}
        <span class="sr-only">{summary.problem.detail}</span>
      {/if}
    </p>
  {:else if node.kind !== 'switch' && node.kind !== 'merge'}
    <p class="mt-2 truncate rounded-md bg-muted px-2 py-1 font-mono text-[11.5px]">
      {summary.preview}
    </p>
  {/if}

  {#if detached}
    <p
      class="mt-2 flex items-center gap-1.5 rounded-md border border-warning/40 bg-warning/10 px-2 py-1 text-[11.5px]"
      data-hint={t(blueprintMessages.detachedHint)}
    >
      <UnplugIcon class="size-3.5 shrink-0 text-warning" />
      {t(blueprintMessages.detached)}
      <span class="sr-only">{t(blueprintMessages.detachedHint)}</span>
    </p>
  {/if}

  {#if summary.workingDir || summary.variables || summary.secrets}
    <div class="mt-2 flex items-center gap-2.5 text-[11px] text-muted-foreground">
      {#if summary.workingDir}
        <span class="flex min-w-0 items-center gap-1">
          <FolderIcon class="size-3 shrink-0" /><span class="truncate">{summary.workingDir}</span>
        </span>
      {/if}
      {#if summary.variables}
        <span class="shrink-0">{t(blueprintMessages.variables(summary.variables))}</span>
      {/if}
      {#if summary.secrets}
        <span class="flex shrink-0 items-center gap-1">
          <LockIcon class="size-3" />{t(blueprintMessages.secrets(summary.secrets))}
        </span>
      {/if}
    </div>
  {/if}

  {#snippet port(name: string, error: boolean)}
    <div
      class={cn(
        'relative -mr-3 flex items-center justify-end pr-3 font-mono text-[11px]',
        error ? 'text-destructive' : 'text-muted-foreground',
      )}
      style="height: {PORT_ROW_HEIGHT}px;"
    >
      <span class="truncate">{name}</span>
      <Handle type="source" id={name} position={Position.Right} class={cn(error ? errorHandleClass : handle, STACKED_HANDLE_ZONE)} />
    </div>
  {/snippet}

  {#if node.kind === 'switch'}
    <div class="mt-2 flex flex-col">
      {#each summary.outputs as output (output.port)}
        {@render port(output.port ?? '', false)}
      {/each}
    </div>
  {:else}
    <!-- First in the document: an edge with no port leaves from the first handle. -->
    <Handle type="source" position={Position.Right} class={handle} />
    {#each summary.outputs.filter(output => output.error) as output (output.port)}
      {@render port(output.port ?? '', true)}
    {/each}
  {/if}
</div>
