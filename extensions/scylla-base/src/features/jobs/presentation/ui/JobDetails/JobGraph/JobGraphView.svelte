<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    Background,
    BackgroundVariant,
    Controls,
    SvelteFlow,
    useSvelteFlow,
    type Edge,
    type FitViewOptions,
    type NodeTypes,
  } from '@xyflow/svelte';
  import '@xyflow/svelte/dist/style.css';
  import { FLOW_CONTROLS_CLASS } from '@shared/presentation/ui/layout/flow-controls.ts';
  import { keepFitted } from '@scylla/ui';
  import type {
    JobFlowNode,
    JobStartFlowNode,
  } from '@base/features/jobs/presentation/presenters/job-graph.presenter.ts';
  import JobGraphNode from './JobGraphNode.svelte';
  import JobStartNode from './JobStartNode.svelte';

  interface Props {
    nodes: (JobStartFlowNode | JobFlowNode)[];
    edges: Edge[];
    /** The card of the open log. Undefined: no open log. */
    openId?: string;
    onPaneClick: () => void;
    children?: Snippet;
  }

  let { nodes, edges, openId, onPaneClick, children }: Props = $props();

  const nodeTypes: NodeTypes = { jobNode: JobGraphNode, startNode: JobStartNode };
  // A pipeline of 256 nodes fits too: the view may zoom far out.
  const FIT_VIEW_OPTIONS: FitViewOptions = { padding: 0.15, maxZoom: 1, minZoom: 0.01 };

  const { fitView } = useSvelteFlow();

  /** Beside an open log, the whole graph is too small to read: the view frames its node and the next ones. */
  const fit = () => {
    const near =
      openId === undefined
        ? undefined
        : edges
            .filter(edge => edge.source === openId || edge.target === openId)
            .flatMap(edge => [{ id: edge.source }, { id: edge.target }]);
    void fitView({ ...FIT_VIEW_OPTIONS, ...(near?.length && { nodes: near }) });
  };

  /** The view frames the graph until the user pans or zooms; the fit button frames it again. */
  let fitted = $state(true);

  const onControlsClick = (event: MouseEvent) => {
    const button = (event.target as Element).closest('button');
    if (button) fitted = button.classList.contains('svelte-flow__controls-fitview');
  };
</script>

<!-- Nothing moves, links or goes: a click on a node opens its logs, the view pans and zooms. -->
<div
  class="graph h-full w-full"
  {@attach keepFitted(() => ({ fitted, fit }))}
>
  <SvelteFlow
    {nodes}
    {edges}
    {nodeTypes}
    fitView
    fitViewOptions={FIT_VIEW_OPTIONS}
    minZoom={0.01}
    nodesDraggable={false}
    nodesConnectable={false}
    elementsSelectable={false}
    deleteKey={null}
    selectionKey={null}
    multiSelectionKey={null}
    zoomOnDoubleClick={false}
    onpaneclick={onPaneClick}
    onmove={event => {
      // A move with no event is the code's own, such as a fit.
      if (event) fitted = false;
    }}
  >
    <!-- The dots of the canvas of the editor. -->
    <Background variant={BackgroundVariant.Dots} gap={16} size={1} class="bg-background!" />
    <Controls
      showLock={false}
      fitViewOptions={FIT_VIEW_OPTIONS}
      onclick={onControlsClick}
      class={FLOW_CONTROLS_CLASS}
    />
    {@render children?.()}
  </SvelteFlow>
</div>

<style>
  /* The cursor of the canvas of the editor: an arrow, and a closed hand during a drag. */
  .graph :global(.svelte-flow__pane.draggable) {
    cursor: default;
  }

  .graph :global(.svelte-flow__pane.dragging) {
    cursor: grabbing;
  }

  /* The colours of the theme, as the canvas of the editor has them. */
  .graph :global(.svelte-flow__controls-button) {
    --xy-controls-button-background-color: var(--card);
    --xy-controls-button-background-color-hover: var(--muted);
    --xy-controls-button-color: var(--foreground);
    --xy-controls-button-color-hover: var(--foreground);
    --xy-controls-button-border-color: var(--border);
  }

  @media (prefers-reduced-motion: reduce) {
    .graph :global(.svelte-flow__edge.animated path) {
      animation: none;
    }
  }

  /* The reduced motion of the app (`motion.store.ts` of `@scylla/ui`). */
  :global([data-motion='reduce']) .graph :global(.svelte-flow__edge.animated path) {
    animation: none;
  }

  .graph :global(.svelte-flow__attribution) {
    background: transparent;
  }
</style>
