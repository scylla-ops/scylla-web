<script lang="ts">
  import {
    Background,
    BackgroundVariant,
    Controls,
    SvelteFlow,
    useConnection,
    useSvelteFlow,
    type EdgeTypes,
    type FitViewOptions,
    type NodeTypes,
    type OnConnectEnd,
    type XYPosition,
  } from '@xyflow/svelte';
  import '@xyflow/svelte/dist/style.css';
  import { FLOW_CONTROLS_CLASS } from '@shared/presentation/ui/layout/flow-controls.ts';
  import './flow-theme.css';
  import { keepFitted } from '@scylla/ui';
  import { t } from '@scylla/ui/i18n';
  import { toast } from '@scylla/ui/utils';
  import type { Blueprint, NodePlacement } from '../blueprint.state.svelte.ts';
  import type { FragmentEntity } from '@base/features/pipeline/domain/entities/fragment.entity.ts';
  import type { NodeAppearancePreference } from './node-appearance-preference.state.svelte.ts';
  import type { QuickAdd } from '@base/features/pipeline/presentation/ui/editor/blueprint/catalog/QuickAddMenu/quick-add.state.svelte.ts';
  import {
    DEFAULT_EDGE_STYLE,
    START_NODE_ID,
    edgeBetween,
  } from '@base/features/pipeline/presentation/mappers/blueprint-flow.mapper.ts';
  import { templateFor, type CatalogEntry } from '@base/features/pipeline/presentation/presenters/catalog.presenter.ts';
  import { pipelineMessages } from '@base/features/pipeline/presentation/messages/pipeline.messages.ts';
  import { setBlueprintCanvas } from './blueprint-canvas.context.ts';
  import CanvasToolbar from './CanvasToolbar.svelte';
  import DeletableEdge from './DeletableEdge.svelte';
  import { linkDropPoint } from '@base/features/pipeline/presentation/presenters/blueprint-geometry.presenter.ts';
  import DropSpot from './DropSpot.svelte';
  import { openNodeOnKey } from './node-keys.attachments.ts';
  import DropPreview from './DropPreview.svelte';
  import { blueprintMessages } from '@base/features/pipeline/presentation/messages/blueprint.messages.ts';
  import { scriptingMessages } from '@base/features/pipeline/presentation/messages/scripting.messages.ts';
  import {
    linkForDrop,
    previewEdges,
    type DropLink,
    type DropNode,
  } from '@base/features/pipeline/presentation/presenters/smart-drop.presenter.ts';
  import {
    DETAILED_NODE,
    MINIMAL_NODE,
    nearestFreeSpot,
  } from '@base/features/pipeline/presentation/presenters/blueprint-geometry.presenter.ts';
  import { acceptPaletteDrop } from '../palette-drag/palette-drag.attachments.ts';
  import { isFragment, type PaletteDrag, type PaletteEntry } from '../palette-drag/palette-drag.state.svelte.ts';
  import { NODE_APPEARANCE_VIEWS, nodePositionAt } from './nodes/node-appearances.registry.ts';
  import StartNode from './nodes/StartNode.svelte';
  import PipelineNode from './nodes/PipelineNode.svelte';
  import FragmentNode from './nodes/FragmentNode.svelte';
  import QuickAddMenu from '../catalog/QuickAddMenu/QuickAddMenu.svelte';

  interface Props {
    blueprint: Blueprint;
    appearance: NodeAppearancePreference;
    quickAdd: QuickAdd;
    drag: PaletteDrag;
    entries: readonly CatalogEntry[];
    /** The nodes and the edges are faded: an older version than the one the page talks about. */
    dimmed?: boolean;
    /** Called once: the nodes are measured and the view frames them. */
    onReady?: () => void;
    fragmentOf: (fragmentId: string) => FragmentEntity | undefined;
    /** The saved pipeline. None for a new pipeline. */
    pipelineId?: string;
    /** Adds the block, and returns its id. */
    onAddFragment: (fragment: FragmentEntity, placement: NodePlacement) => string;
  }

  let {
    blueprint,
    appearance,
    quickAdd,
    drag,
    entries,
    dimmed = false,
    onReady,
    fragmentOf,
    onAddFragment,
    pipelineId,
  }: Props = $props();

  const nodeTypes: NodeTypes = {
    pipelineNode: PipelineNode,
    fragmentNode: FragmentNode,
    startNode: StartNode,
  };
  const edgeTypes: EdgeTypes = { deletable: DeletableEdge };

  /** A long pipeline zooms out until each node is in the view. */
  const MIN_ZOOM = 0.1;
  const FIT_VIEW_OPTIONS: FitViewOptions = { padding: 0.25, maxZoom: 1, minZoom: MIN_ZOOM };

  const { screenToFlowPosition, fitView } = useSvelteFlow();

  /** The view frames all the nodes until the user pans or zooms; the fit button frames them again. */
  let fitted = $state(true);
  // A drag on the pane draws a selection box instead of moving the view, as Shift does.
  let selectMode = $state(false);
  // A read-only canvas hides the button, so the mode must not outlive it.
  const selecting = $derived(selectMode && !blueprint.readOnly);

  const onControlsClick = (event: MouseEvent) => {
    const button = (event.target as Element).closest('button');
    if (button) fitted = button.classList.contains('svelte-flow__controls-fitview');
  };

  setBlueprintCanvas({
    appearance: () => appearance.current,
    isDetached: nodeId => blueprint.isDetached(nodeId),
    issueOf: nodeId => blueprint.issueOf(nodeId),
    hasErrorPort: nodeId => blueprint.hasErrorPort(nodeId),
    iconHintOf: definition => templateFor(entries, definition)?.icon,
    insertOnEdge: (edgeId, at) => quickAdd.open({ ...at, link: { replacing: edgeId } }),
    fragmentOf: fragmentId => fragmentOf(fragmentId),
    pipelineId: () => pipelineId,
  });

  /** The boxes of the nodes, in graph points: what a drop measures its choice on. */
  const dropNodes = $derived<DropNode[]>(
    blueprint.flowNodes.map(({ id, position, measured }) => ({
      id,
      x: position.x,
      y: position.y,
      width: measured?.width ?? (appearance.current === 'minimal' ? MINIMAL_NODE.width : DETAILED_NODE.width),
      height: measured?.height ?? (appearance.current === 'minimal' ? MINIMAL_NODE.tile : DETAILED_NODE.height),
    })),
  );

  /** The position of a new node near `position`: on a free spot, so it overlaps no node. */
  const freeSpotNear = (position: XYPosition): XYPosition => {
    const { anchor } = NODE_APPEARANCE_VIEWS[appearance.current];
    return nearestFreeSpot(dropNodes, position, { width: anchor.x * 2, height: anchor.y * 2 });
  };

  /** The one choice of the preview and of the drop: on an edge, inside it; else after the nearest node before it. */
  const linkAt = (position: XYPosition, edgeId: string | undefined): DropLink => {
    const { anchor } = NODE_APPEARANCE_VIEWS[appearance.current];
    return linkForDrop({
      nodes: dropNodes,
      point: { x: position.x + anchor.x, y: position.y + anchor.y },
      edgeId,
      startId: START_NODE_ID,
    });
  };

  /** Dropped, the entry joins the graph as the preview showed; one "Undo" takes it back. */
  const dropEntry = (entry: PaletteEntry, position: XYPosition, link: DropLink) => {
    const placement: NodePlacement = link ? { ...link, position } : { detached: true, position };
    const replaced =
      link && 'replacing' in link ? blueprint.edges.find(edge => edge.id === link.replacing) : undefined;
    const id = isFragment(entry)
      ? onAddFragment(entry, placement)
      : blueprint.addNode(entry.nodeId, entry.definition, placement);
    toast(t(blueprintMessages.nodeAdded), {
      action: { label: t(scriptingMessages.undo), onClick: () => blueprint.undoAdd(id, replaced) },
    });
  };

  /** The edges that the drop in progress makes. */
  const preview = $derived.by(() => {
    if (!drag.spot) return [];
    const { anchor } = NODE_APPEARANCE_VIEWS[appearance.current];
    return previewEdges({
      appearance: appearance.current,
      nodes: dropNodes,
      edges: blueprint.edges,
      link: drag.link,
      spot: { id: '', ...drag.spot, width: anchor.x * 2, height: anchor.y * 2 },
    });
  });

  const clientPoint = (event: MouseEvent | TouchEvent): XYPosition => {
    const point = 'changedTouches' in event ? event.changedTouches[0] : event;
    return { x: point.clientX, y: point.clientY };
  };

  /** A link dropped on empty canvas asks which node to create there; the new node waits for the port of the link. */
  const onConnectEnd: OnConnectEnd = (event, connection) => {
    const from = connection.fromNode;
    const droppedOnEmpty = !connection.isValid && !connection.toNode;
    if (!from || !droppedOnEmpty || connection.fromHandle?.type !== 'source') return;

    const client = clientPoint(event);
    const port = connection.fromHandle.id ?? undefined;
    quickAdd.open({ client, flow: screenToFlowPosition(client), link: { after: from.id, port } });
  };

  const connection = useConnection();

  /** The place of the node that a drop creates: a palette entry, or a link pulled onto empty canvas. */
  const spot = $derived.by(() => {
    if (drag.spot) return drag.spot;
    const point = linkDropPoint(connection.current);
    return point && freeSpotNear(nodePositionAt(appearance.current, point));
  });
</script>

<div
  role="application"
  aria-label={t(pipelineMessages.blueprint)}
  class="canvas relative h-full min-w-0 flex-1"
  class:dimmed
  {@attach openNodeOnKey(nodeId => blueprint.inspect(nodeId))}
  {@attach acceptPaletteDrop(() => ({
    drag,
    // The middle of the node lands on the pointer: the dragged icon is in the middle of the outline.
    positionAt: client => freeSpotNear(nodePositionAt(appearance.current, screenToFlowPosition(client))),
    linkAt,
    drop: dropEntry,
  }))}
  {@attach keepFitted(() => ({ fitted, fit: () => void fitView(FIT_VIEW_OPTIONS) }))}
>
  <!--
    `nodes` and `edges` are bound: the library drags, selects and deletes; the callbacks report the
    changes. Only a click opens the side panel: a drag neither selects nor opens.
  -->
  <SvelteFlow
    bind:nodes={blueprint.flowNodes}
    bind:edges={blueprint.edges}
    {nodeTypes}
    {edgeTypes}
    fitView
    fitViewOptions={FIT_VIEW_OPTIONS}
    minZoom={MIN_ZOOM}
    deleteKey={blueprint.readOnly ? null : ['Backspace', 'Delete']}
    nodesConnectable={!blueprint.readOnly}
    clickConnect={false}
    selectNodesOnDrag={false}
    selectionOnDrag={selecting}
    panOnDrag={selecting ? [1, 2] : true}
    edgesFocusable={!blueprint.readOnly}
    elementsSelectable={!blueprint.readOnly}
    defaultEdgeOptions={DEFAULT_EDGE_STYLE}
    onbeforeconnect={connection =>
      blueprint.canConnect(connection)
        ? edgeBetween(connection.source, connection.target, connection.sourceHandle)
        : false}
    onconnect={() => blueprint.sync()}
    onconnectend={onConnectEnd}
    ondelete={() => blueprint.sync()}
    onnodeclick={({ node }) => blueprint.inspect(node.id)}
    onnodedragstop={({ nodes }) => blueprint.placesMoved(nodes)}
    onselectiondragstop={(_, nodes) => blueprint.placesMoved(nodes)}
    onpaneclick={() => blueprint.inspect(null)}
    oninit={() => void fitView(FIT_VIEW_OPTIONS).then(() => onReady?.())}
    onmove={event => {
      // A move with no event is the code's own, such as a fit.
      if (event) fitted = false;
    }}
  >
    <Background variant={BackgroundVariant.Dots} gap={16} size={1} class="bg-background!" />
    <Controls
      showLock={false}
      fitViewOptions={FIT_VIEW_OPTIONS}
      onclick={onControlsClick}
      class={FLOW_CONTROLS_CLASS}
    />
    <CanvasToolbar
      appearance={appearance.current}
      onAppearanceChange={next => appearance.set(next)}
      onArrange={() => blueprint.arrange()}
      selectMode={blueprint.readOnly ? undefined : selectMode}
      onSelectModeChange={next => (selectMode = next)}
    />
    {#if drag.spot}
      <DropPreview edges={preview} />
    {/if}
    {#if spot}
      <DropSpot
        position={spot}
        footprint={NODE_APPEARANCE_VIEWS[appearance.current].footprint}
      />
    {/if}
  </SvelteFlow>

  {#if drag.spot}
    <p
      class="pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full border border-border bg-card px-3 py-1.5 text-center text-xs text-muted-foreground shadow-xs"
    >
      {t(drag.detached ? blueprintMessages.dropHintDetached : blueprintMessages.dropHint)}
    </p>
  {/if}

  <QuickAddMenu {quickAdd} />
</div>

<style>
  /*
    The canvas keeps the cursor of the system, as the rest of the app does: an arrow on the pane, a
    pointer on a node. The closed hand of the library shows only during a drag.
  */
  .canvas :global(.svelte-flow__pane.draggable) {
    cursor: default;
  }

  .canvas :global(.svelte-flow__node.draggable),
  .canvas :global(.svelte-flow__nodesselection-rect) {
    cursor: pointer;
  }

  /* A node that the keyboard reaches shows it, also on a read-only canvas. */
  .canvas :global(.svelte-flow__node:focus-visible) {
    outline: 2px solid var(--ring);
    outline-offset: 4px;
    border-radius: 12px;
  }

  .canvas :global(.svelte-flow__pane.dragging),
  .canvas :global(.svelte-flow__node.dragging) {
    cursor: grabbing;
  }

  .canvas.dimmed :global(.svelte-flow__viewport) {
    opacity: 0.4;
  }
</style>
