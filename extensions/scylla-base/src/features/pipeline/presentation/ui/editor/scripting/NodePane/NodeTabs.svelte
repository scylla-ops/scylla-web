<script lang="ts">
  import type { Snippet } from 'svelte';
  import ColumnsIcon from '@lucide/svelte/icons/columns-2';
  import CopyIcon from '@lucide/svelte/icons/copy';
  import XIcon from '@lucide/svelte/icons/x';
  import { Button, Tooltip, TooltipContent, TooltipTrigger } from '@scylla/ui/primitives';
  import { t } from '@scylla/ui/i18n';
  import { cn, copyToClipboard } from '@scylla/ui/utils';
  import {
    runsStep,
    type PipelineNodeEntity,
  } from '@base/features/pipeline/domain/entities/pipeline-node.entity.ts';
  import { nodePreview } from '@base/features/pipeline/presentation/presenters/node-summary.presenter.ts';
  import type { NodePane } from '../node-panes.state.svelte.ts';
  import type { PipelineScripting } from '../pipeline-scripting.state.svelte.ts';
  import { scriptingMessages } from '@base/features/pipeline/presentation/messages/scripting.messages.ts';

  interface Props {
    scripting: PipelineScripting;
    pane: NodePane;
    index: number;
    /** The node the pane shows. */
    node?: PipelineNodeEntity;
    /** At the start and at the end of the bar: where the view puts the toggles of its side panels. */
    leading?: Snippet;
    trailing?: Snippet;
  }

  let { scripting, pane, index, node, leading, trailing }: Props = $props();

  // A script is copied as it runs; a command as one line.
  const copyNode = (node: PipelineNodeEntity) =>
    copyToClipboard(node.kind === 'script' ? node.script : nodePreview(node));
</script>

<div class="flex h-10 shrink-0 items-stretch border-b bg-muted/40">
  {#if leading}
    <div class="flex shrink-0 items-center border-r px-1.5">{@render leading()}</div>
  {/if}
  <div
    role="group"
    aria-label={t(scriptingMessages.openNodes)}
    class="relative flex min-w-0 flex-1 items-stretch overflow-x-auto"
  >
    {#each pane.tabs as tab (tab)}
      {@const active = tab === pane.active}
      <div
        class={cn(
          'flex shrink-0 items-center border-r pr-1 font-mono text-[13px]',
          active ? 'bg-card text-foreground shadow-[inset_0_2px_0_var(--primary)]' : 'text-muted-foreground',
        )}
      >
        <!-- The tab fills the height of the strip, which touches the editor card: an inset ring.
             Its right padding takes the place of a gap, so the ring does not touch the name. -->
        <button
          type="button"
          aria-current={active ? 'true' : undefined}
          class="h-full pr-1 pl-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          onclick={() => scripting.panes.open(tab, index)}
        >
          {tab}
        </button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={t(scriptingMessages.closeTab(tab))}
          onclick={() => scripting.panes.close(tab, index)}
        >
          <XIcon class="size-3" />
        </Button>
      </div>
    {/each}
  </div>

  <div class="flex shrink-0 items-center gap-0.5 px-1.5">
    <!-- A switch and a merge run nothing to copy. -->
    {#if node && runsStep(node)}
      <Tooltip>
        <TooltipTrigger>
          {#snippet child({ props })}
            <Button
              {...props}
              variant="ghost"
              size="icon-sm"
              aria-label={t(scriptingMessages.copyNode)}
              onclick={() => copyNode(node)}
            >
              <CopyIcon class="size-4" />
            </Button>
          {/snippet}
        </TooltipTrigger>
        <TooltipContent>{t(scriptingMessages.copyNode)}</TooltipContent>
      </Tooltip>
    {/if}
    {#if scripting.panes.canSplit}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t(scriptingMessages.splitEditor)}
        disabled={!node}
        onclick={() => scripting.panes.split()}
      >
        <ColumnsIcon class="size-4" />
      </Button>
    {:else}
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label={t(scriptingMessages.closePane)}
        onclick={() => scripting.panes.closePane(index)}
      >
        <XIcon class="size-4" />
      </Button>
    {/if}
    {@render trailing?.()}
  </div>
</div>
