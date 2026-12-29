<script lang="ts">
  import type { Snippet } from 'svelte';
  import { SvelteFlowProvider } from '@xyflow/svelte';
  import { t } from '@scylla/ui/i18n';
  import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
  import {
    START_NODE_ID,
    jobGraph,
  } from '@base/features/jobs/presentation/presenters/job-graph.presenter.ts';
  import { jobsMessages } from '@base/features/jobs/presentation/messages/jobs.messages.ts';
  import { setJobGraph } from './job-graph.context.ts';
  import JobGraphView from './JobGraphView.svelte';

  interface Props {
    job: JobEntity;
    /** The node of the open log (`null`: the whole job): it has a ring. Undefined: no open log. */
    selectedId: string | null | undefined;
    /** A click on a node: the page opens its log. */
    onSelectNode: (nodeId: string | null) => void;
    /** The seconds that a node ran. */
    durationOf: (nodeId: string) => number | null;
    /** A click on the empty canvas. */
    onPaneClick: () => void;
    /** The panels over the canvas. */
    children?: Snippet;
  }

  let { job, selectedId, onSelectNode, durationOf, onPaneClick, children }: Props = $props();

  setJobGraph({
    select: nodeId => onSelectNode(nodeId),
    isSelected: nodeId => nodeId === selectedId,
    durationOf: nodeId => durationOf(nodeId),
  });

  // The same query as the list: each poll draws the job again.
  const graph = $derived(jobGraph(job));
</script>

<!-- The graph of the job, read-only: the path that it took. A click on a node opens its log. -->
<section aria-label={t(jobsMessages.jobGraph)} class="h-full">
  <!-- The provider lets the view fit the graph again at a resize. -->
  <SvelteFlowProvider>
    <JobGraphView
      nodes={graph.nodes}
      edges={graph.edges}
      openId={selectedId === null ? START_NODE_ID : selectedId}
      {onPaneClick}
      {children}
    />
  </SvelteFlowProvider>
</section>
