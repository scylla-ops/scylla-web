<script lang="ts">
  import ZapIcon from '@lucide/svelte/icons/zap';
  import { createQuery } from '@scylla/core-sdk';
  import { t } from '@scylla/ui/i18n';
  import { Badge } from '@scylla/ui/primitives';
  import type { PipelineStartContext } from '@base/features/pipeline';
  import { triggerPanelMessages } from '@base/features/triggers/presentation/messages/trigger-panel.messages.ts';
  import { triggerQueries } from '@base/features/triggers/presentation/triggers.queries.ts';

  interface Props {
    context: PipelineStartContext;
  }

  let { context }: Props = $props();

  const query = createQuery(() => triggerQueries.byPipeline(context.pipelineId));
  const count = $derived(query.data?.length);
  const label = $derived(count === undefined ? '' : t(triggerPanelMessages.triggerCount(count)));
</script>

<!-- On the start node: the count of the triggers of the pipeline. A click on the node opens them. -->
{#if count !== undefined}
  <Badge variant="secondary" size="count" class="px-1.5" data-hint={label}>
    <ZapIcon aria-hidden="true" />
    <span aria-hidden="true">{count}</span>
    <span class="sr-only">{label}</span>
  </Badge>
{/if}
