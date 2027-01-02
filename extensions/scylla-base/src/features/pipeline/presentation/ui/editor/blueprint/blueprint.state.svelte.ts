import { untrack } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';
import type { Connection, XYPosition } from '@xyflow/svelte';
import { activeLocale, t } from '@scylla/ui/i18n';
import { toast } from '@scylla/ui/utils';
import {
  definitionOf,
  runsStep,
  type PipelineNodeEntity,
  type NodeDefinition,
} from '@base/features/pipeline/domain/entities/pipeline-node.entity.ts';
import * as pipeline from '@base/features/pipeline/domain/entities/pipeline.entity.ts';
import { ERROR_PORT } from '@base/features/pipeline/domain/structs/port-name.struct.ts';
import type { PipelineLayout } from '@base/features/pipeline/domain/structs/pipeline-layout.struct.ts';
import {
  instantiate,
  type FragmentEntity,
  type FragmentLink,
  type FragmentVersion,
  type ParameterValues,
} from '@base/features/pipeline/domain/entities/fragment.entity.ts';
import {
  layoutNodes,
  positionAfter,
} from '@base/features/pipeline/presentation/presenters/blueprint-layout.presenter.ts';
import { nearestFreeSpot } from '@base/features/pipeline/presentation/presenters/blueprint-geometry.presenter.ts';
import { dependencyText } from '@base/features/pipeline/presentation/mappers/pipeline-document.mapper.ts';
import { nodeMessages } from '@base/features/pipeline/presentation/messages/node.messages.ts';
import { scriptingMessages } from '@base/features/pipeline/presentation/messages/scripting.messages.ts';
import type { PortChange } from '@base/features/pipeline/presentation/ui/editor/node/switch-draft.state.svelte.ts';
import {
  START_NODE_ID,
  blockOf,
  depsOf,
  edgeBetween,
  expandBlocks,
  edgeId,
  flowToNodes,
  linksOf,
  nodeOf,
  nodesToFlow,
  type FlowEdge,
  type FlowNode,
  type FragmentFlowNode,
  type PipelineFlowNode,
} from '@base/features/pipeline/presentation/mappers/blueprint-flow.mapper.ts';
import type { NodePlaces } from './node-places.state.svelte.ts';

export interface BlueprintParams {
  /** Getters: the editor's document changes. */
  nodes: () => PipelineNodeEntity[];
  pipelineName: () => string;
  onNodesChange: (nodes: PipelineNodeEntity[]) => void;
  /** The fragments that the pipeline links: their nodes are drawn as one block each. */
  links?: () => FragmentLink[];
  onLinksChange?: (links: FragmentLink[]) => void;
  /** Read at each build of the graph: a later save of a place does not move a node. */
  savedLayout?: () => PipelineLayout | null | undefined;
  places?: NodePlaces;
  /**
   * A pipeline that the server does not let change, such as a file pipeline: the graph only shows
   * it. A click still opens a node or the start node, and a move still saves its place.
   */
  locked?: () => boolean;
  /** The pipeline is saved: a click on its start node opens the panel of what starts it. */
  startPanel?: () => boolean;
}

/** How a new node joins the graph: after a node (by default the start node) or one of its ports, or inside an edge. */
export type NodeLink = { after?: string; port?: string } | { replacing: string };

/** `detached`: no edge, the node waits where it is dropped. */
export type NodePlacement = (NodeLink | { detached: true }) & { position?: XYPosition };

/** What a block links: the version of a fragment, and the values of its parameters. */
export interface BlockContent {
  fragment: Pick<FragmentEntity, 'id' | 'name'>;
  version: FragmentVersion;
  values: ParameterValues;
}

/**
 * The canvas graph, in node with the script. The script owns the nodes, the
 * canvas owns the positions, so the graph cannot be derived from the nodes.
 * `lastEmitted` recognises the echo of our own edits, or one edit would loop.
 * `@xyflow/svelte` writes added and deleted elements itself: `sync` publishes them.
 *
 * The side panel shows `inspected`, which a click opens and nothing else: the selection of the
 * canvas (a drag, a box, the delete key) never opens or closes it.
 *
 * The edges are the needs: an edge from a port leaves from its handle. The error output of a node
 * shows while its toggle is on (`errorOutputs`, never saved: the server has no field for it) or
 * while an edge leaves from it.
 */
export const createBlueprint = (params: BlueprintParams) => {
  // `$state.raw`: replaced whole, never mutated.
  let flowNodes = $state.raw<FlowNode[]>([]);
  let edges = $state.raw<FlowEdge[]>([]);
  let inspectedId = $state<string | null>(null);
  /** Bumped when an "Undo" or the text changes the inspected node: the inspector builds its draft again. */
  let revision = $state(0);
  const errorOutputs = new SvelteSet<string>();
  /** Nodes put at a point (a drop, a pick) that xyflow has not measured yet. */
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- read by the effect below, which `flowNodes` already re-runs
  const unsettled = new Set<string>();

  let lastEmitted = '';

  const keyOf = (nodes: PipelineNodeEntity[], links: FragmentLink[], name: string) =>
    JSON.stringify({ nodes, links, name });

  const emit = () => {
    if (readOnly) return;
    const nodes = flowToNodes(flowNodes, edges);
    const links = linksOf(flowNodes);
    const key = keyOf(nodes, links, params.pipelineName());
    if (key === lastEmitted) return;

    lastEmitted = key;
    params.onNodesChange(nodes);
    params.onLinksChange?.(links);
  };

  /** Builds the graph again. A node that is still there keeps its place and its selection: only a new one is laid out. */
  const rebuild = (nodes: PipelineNodeEntity[], links: FragmentLink[], name: string) => {
    const flow = nodesToFlow(
      nodes,
      name,
      untrack(() => params.savedLayout?.()),
      links,
    );
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup table local to this run, never state
    const previous = new Map(untrack(() => flowNodes).map(flowNode => [flowNode.id, flowNode]));
    flowNodes = flow.flowNodes.map(flowNode => {
      const kept = previous.get(flowNode.id);
      return kept ? { ...flowNode, position: kept.position, selected: kept.selected } : flowNode;
    });
    edges = flow.edges;
  };

  // It tracks nothing that it writes, so it never re-triggers itself.
  $effect(() => {
    const nodes = params.nodes();
    const links = params.links?.() ?? [];
    const name = params.pipelineName();
    if (keyOf(nodes, links, name) === lastEmitted) return;

    const before = untrack(inspectedDefinition);
    rebuild(nodes, links, name);
    lastEmitted = keyOf(nodes, links, name);
    // An old draft would put back the old values at its next edit.
    untrack(() => {
      if (inspectedDefinition() !== before) revision += 1;
    });
  });

  /**
   * Two nodes share an id: the graph shows them, marked, but cannot edit them, as an edit goes
   * through the ids. The document is never rewritten to remove the repeat.
   */
  const repeated = $derived(pipeline.repeatedNodeIds(params.nodes()).length > 0);
  const locked = $derived(params.locked?.() ?? false);
  const readOnly = $derived(repeated || locked);

  const inspected = $derived(
    flowNodes.find(
      (flowNode): flowNode is PipelineFlowNode => flowNode.id === inspectedId && !!nodeOf(flowNode),
    ),
  );

  const inspectedDefinition = () => {
    const node = inspected && nodeOf(inspected);
    return node && JSON.stringify(definitionOf(node));
  };

  const inspectedBlock = $derived(
    flowNodes.find(
      (flowNode): flowNode is FragmentFlowNode =>
        flowNode.id === inspectedId && !!blockOf(flowNode),
    ),
  );

  /** The nodes that the canvas selection holds, a box or a click with Shift: a fragment can be made of them. */
  const selectedNodes = $derived(
    flowNodes.flatMap(flowNode => {
      const node = flowNode.selected ? nodeOf(flowNode) : undefined;
      return node ? [node] : [];
    }),
  );

  /** The blocks that the canvas selection holds: they can be deleted, not saved into a fragment. */
  const selectedBlocks = $derived(
    flowNodes.filter((flowNode): flowNode is FragmentFlowNode => !!flowNode.selected && !!blockOf(flowNode)),
  );

  const currentNodes = () => flowToNodes(flowNodes, edges);

  const blockNode = (
    blockId: string,
    { fragment, version, values }: BlockContent,
    position: XYPosition,
    skippedVersion?: number,
  ): FragmentFlowNode => {
    const nodes = instantiate(version, blockId, values);
    return {
      id: blockId,
      type: 'fragmentNode',
      position,
      data: {
        link: {
          blockId,
          fragmentId: fragment.id,
          version: version.number,
          values,
          nodeIds: nodes.map(node => node.id),
          ...(skippedVersion !== undefined && { skippedVersion }),
        },
        nodes,
      },
    };
  };

  /** Removes nodes and blocks, and their edges. The start node stays: it is the pipeline. */
  const removeNodes = (ids: string[]) => {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup table local to a call, never state
    const removed = new Set(ids.filter(id => id !== START_NODE_ID));
    if (!removed.size || readOnly) return;
    if (inspectedId && removed.has(inspectedId)) inspectedId = null;
    removed.forEach(id => errorOutputs.delete(id));
    flowNodes = flowNodes.filter(flowNode => !removed.has(flowNode.id));
    edges = edges.filter(edge => !removed.has(edge.source) && !removed.has(edge.target));
    emit();
  };

  /** The id of a new block: the name of the fragment, with a suffix when a node or a block has it. */
  const blockIdFor = (name: string) =>
    pipeline.uniqueNodeId(
      name,
      // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup table local to a call, never state
      new Set([...currentNodes().map(node => node.id), ...flowNodes.map(flowNode => flowNode.id)]),
    );

  // From the document, which follows each edit: a drag, which only moves the nodes, does not change it.
  const issues = $derived(pipeline.nodeIssues(params.nodes()));

  const hasErrorPort = (id: string) =>
    errorOutputs.has(id) ||
    edges.some(edge => edge.source === id && edge.sourceHandle === ERROR_PORT);

  params.places?.connect(() => flowNodes);

  // The spot of a drop is chosen for a node of the default size; the node is often taller (env,
  // ports, a detached row). Once xyflow measures it, it slides off the nodes it overlaps.
  $effect(() => {
    const current = flowNodes;
    if (unsettled.size === 0) return;
    const measured = current.filter(
      flowNode => unsettled.has(flowNode.id) && flowNode.measured?.width && flowNode.measured?.height,
    );
    if (measured.length === 0) return;

    let next = current;
    for (const node of measured) {
      unsettled.delete(node.id);
      const others = next
        .filter(other => other.id !== node.id)
        .map(({ position, measured: size }) => ({
          ...position,
          width: size?.width ?? 0,
          height: size?.height ?? 0,
        }));
      const size = { width: node.measured?.width ?? 0, height: node.measured?.height ?? 0 };
      const position = nearestFreeSpot(others, node.position, size);
      if (position !== node.position)
        next = next.map(other => (other.id === node.id ? { ...other, position } : other));
    }
    if (next !== current) flowNodes = next;
  });

  /**
   * Writes back what an operation of the pipeline changed in the nodes. The edges are the
   * dependencies of the graph: a rename is followed in them too.
   */
  const applyToNodes = (next: PipelineNodeEntity[], renamed?: { from: string; to: string }) => {
    if (readOnly) return;
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup table local to a call, never state
    const byId = new Map(next.map(node => [node.id, node]));
    const follow = (id: string) => (renamed && id === renamed.from ? renamed.to : id);

    flowNodes = flowNodes.map((flowNode): FlowNode => {
      // The start node is the pipeline, not a node.
      if (flowNode.type !== 'pipelineNode') return flowNode;
      const id = follow(flowNode.id);
      const node = byId.get(id);
      return node ? { ...flowNode, id, data: { node } } : flowNode;
    });

    if (renamed) {
      if (inspectedId === renamed.from) inspectedId = renamed.to;
      if (errorOutputs.delete(renamed.from)) errorOutputs.add(renamed.to);
      edges = edges.map(edge => {
        if (edge.source !== renamed.from && edge.target !== renamed.from) return edge;
        const source = follow(edge.source);
        const target = follow(edge.target);
        return { ...edge, id: edgeId(source, target, edge.sourceHandle), source, target };
      });
    }

    emit();
  };

  /**
   * Removes the edges from a port that goes, and says so with an "Undo" that puts back the node as
   * it was and the edges that still have both ends: the editor has no history.
   */
  const dropPortEdges = (id: string, port: string, before: NodeDefinition) => {
    const dropped = edges.filter(edge => edge.source === id && edge.sourceHandle === port);
    if (!dropped.length) return;
    edges = edges.filter(edge => !dropped.includes(edge));

    const targets = new Intl.ListFormat(activeLocale(), { type: 'unit' }).format(
      dropped.map(edge => edge.target),
    );
    toast(t(nodeMessages.linksRemoved(dependencyText({ node: id, port }), targets)), {
      action: {
        label: t(scriptingMessages.undo),
        onClick: () => {
          // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup table local to a call, never state
          const ids = new Set(flowNodes.map(flowNode => flowNode.id));
          if (!ids.has(id)) return;
          edges = [
            ...edges,
            ...dropped.filter(
              edge => ids.has(edge.target) && !edges.some(other => other.id === edge.id),
            ),
          ];
          if (port === ERROR_PORT) errorOutputs.add(id);
          revision += 1;
          applyToNodes(pipeline.updateNode(currentNodes(), id, before));
        },
      },
    });
  };

  return {
    get flowNodes() {
      return flowNodes;
    },
    set flowNodes(next: FlowNode[]) {
      flowNodes = next;
    },
    get edges() {
      return edges;
    },
    set edges(next: FlowEdge[]) {
      edges = next;
    },
    /** The node the side panel shows. */
    get inspected() {
      return inspected;
    },
    /** The block the side panel shows. */
    get inspectedBlock() {
      return inspectedBlock;
    },
    /** A click on the start node opened its panel: in a locked graph, or for a saved pipeline. */
    get inspectedStart() {
      return inspectedId === START_NODE_ID;
    },
    get selectedNodes() {
      return selectedNodes;
    },
    /**
     * A box selection, of one node or more, which the side panel shows over an open inspector. A
     * click selects only the node it inspects (`inspect`), which is not a selection.
     */
    get selectedBlocks() {
      return selectedBlocks;
    },
    get selecting() {
      const ids = [...selectedNodes.map(node => node.id), ...selectedBlocks.map(block => block.id)];
      const onlyInspected = ids.length === 1 && ids[0] === inspectedId;
      return !readOnly && ids.length > 0 && !onlyInspected;
    },
    /** The links that the blocks of the graph hold. */
    get links() {
      return linksOf(flowNodes);
    },
    get readOnly() {
      return readOnly;
    },
    /** Read only because two nodes share an id: the user can fix it in the Scripting tab. */
    get repeated() {
      return repeated;
    },
    get revision() {
      return revision;
    },

    /** What stops the node from being saved, in its pipeline. */
    issueOf: (id: string) => issues.get(id) ?? null,

    /**
     * Nothing may depend on the start node, which is the pipeline itself, and no link may close a
     * loop: the source must not wait for the target already. Only a node that runs a step has an
     * error output.
     */
    canConnect: ({ source, target, sourceHandle }: Connection) => {
      if (readOnly || target === START_NODE_ID || source === target) return false;
      const nodes = currentNodes();
      const from = nodes.find(node => node.id === source);
      if (sourceHandle === ERROR_PORT && !(from && runsStep(from))) return false;
      // A block stands for its nodes: no node of the target may wait for a node of the source.
      const targets = expandBlocks(flowNodes, [target], 'first');
      return !expandBlocks(flowNodes, [source], 'first').some(start =>
        targets.some(end => pipeline.waitsFor(nodes, start, end)),
      );
    },

    sync() {
      emit();
      // The canvas may have deleted the inspected node.
      if (!inspected && !inspectedBlock) inspectedId = null;
    },

    /** A node no edge goes into: saving links it to the start node, so the canvas warns. */
    isDetached: (id: string) => !edges.some(edge => edge.target === id),

    /** The needs of the node: the inspector lists them. */
    dependenciesOf: (id: string) => depsOf(edges, id),

    hasErrorPort,

    /** The nodes whose outputs the switch can read. */
    outputNodesOf: (id: string) => pipeline.outputCandidates(params.nodes(), id),

    /** On: the node shows its error output. Off: it goes, with its edges ("Undo" puts them back). */
    setErrorOutput(id: string, on: boolean) {
      if (readOnly) return;
      if (on) {
        errorOutputs.add(id);
        return;
      }
      errorOutputs.delete(id);
      const node = currentNodes().find(other => other.id === id);
      if (!node) return;
      dropPortEdges(id, ERROR_PORT, definitionOf(node));
      emit();
    },

    /** Adds the node; the caller opens it with `inspect` when a click asked for it. Returns its final id. */
    addNode(desiredId: string, value: NodeDefinition, placement: NodePlacement = {}): string {
      if (readOnly) return desiredId;
      const { id } = pipeline.addNode(currentNodes(), desiredId, value);
      const replaced =
        'replacing' in placement ? edges.find(edge => edge.id === placement.replacing) : undefined;
      const after = 'after' in placement ? placement.after : undefined;
      const source = replaced?.source ?? after ?? START_NODE_ID;
      const port = replaced?.sourceHandle ?? ('port' in placement ? placement.port : undefined);

      const flowNode: PipelineFlowNode = {
        id,
        type: 'pipelineNode',
        position: placement.position ?? positionAfter(flowNodes, replaced?.source ?? after),
        data: { node: { id, deps: [], ...value } },
      };

      if (placement.position) unsettled.add(id);
      flowNodes = [...flowNodes, flowNode];
      edges = [
        ...edges.filter(edge => edge !== replaced),
        ...('detached' in placement ? [] : [edgeBetween(source, id, port)]),
        ...(replaced ? [edgeBetween(id, replaced.target)] : []),
      ];

      emit();
      return id;
    },

    /**
     * Takes back an `addNode` or `addBlock`: the node goes with its edges, and the edge that it
     * replaced comes back when both its ends are still there. One step, whatever the placement.
     */
    undoAdd(id: string, replaced?: FlowEdge) {
      if (readOnly || !flowNodes.some(flowNode => flowNode.id === id)) return;
      if (inspectedId === id) inspectedId = null;
      flowNodes = flowNodes.filter(flowNode => flowNode.id !== id);
      edges = edges.filter(edge => edge.source !== id && edge.target !== id);
      if (
        replaced &&
        flowNodes.some(flowNode => flowNode.id === replaced.source) &&
        flowNodes.some(flowNode => flowNode.id === replaced.target) &&
        !edges.some(edge => edge.id === replaced.id)
      ) {
        edges = [...edges, replaced];
      }
      emit();
    },

    /** Adds a block that links the fragment, like `addNode`. Returns its id. */
    addBlock(content: BlockContent, placement: NodePlacement = {}): string {
      const blockId = blockIdFor(content.fragment.name);
      if (readOnly) return blockId;
      const replaced =
        'replacing' in placement ? edges.find(edge => edge.id === placement.replacing) : undefined;
      const after = 'after' in placement ? placement.after : undefined;
      const position = placement.position ?? positionAfter(flowNodes, replaced?.source ?? after);

      if (placement.position) unsettled.add(blockId);
      flowNodes = [...flowNodes, blockNode(blockId, content, position)];
      edges = [
        ...edges.filter(edge => edge !== replaced),
        ...('detached' in placement
          ? []
          : [edgeBetween(replaced?.source ?? after ?? START_NODE_ID, blockId)]),
        ...(replaced ? [edgeBetween(blockId, replaced.target)] : []),
      ];

      emit();
      return blockId;
    },

    /** A node after these nodes waits for a port of one of them: a block, which has no port, cannot take their place. */
    portLeaving(ids: string[]): boolean {
      const inside = new Set(ids); // eslint-disable-line svelte/prefer-svelte-reactivity -- local to a call
      return edges.some(
        edge => inside.has(edge.source) && !inside.has(edge.target) && !!edge.sourceHandle,
      );
    },

    /**
     * Puts one block in place of the nodes: it waits for what they waited for, and what waited for
     * them waits for it. Returns its id.
     */
    replaceWithBlock(ids: string[], content: BlockContent): string {
      const blockId = blockIdFor(content.fragment.name);
      if (readOnly) return blockId;
      // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup table local to a call, never state
      const leaving = new Set(ids);
      const first = flowNodes.find(flowNode => leaving.has(flowNode.id));

      const kept = edges.flatMap(edge => {
        const source = leaving.has(edge.source) ? blockId : edge.source;
        const target = leaving.has(edge.target) ? blockId : edge.target;
        // A block has no port: an edge from it leaves from its body.
        const port = leaving.has(edge.source) ? undefined : edge.sourceHandle;
        return source === target ? [] : [edgeBetween(source, target, port)];
      });
      flowNodes = [
        ...flowNodes.filter(flowNode => !leaving.has(flowNode.id)),
        { ...blockNode(blockId, content, first?.position ?? { x: 0, y: 0 }), selected: true },
      ];
      // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup table local to a call, never state
      edges = [...new Map(kept.map(edge => [edge.id, edge])).values()];
      if (inspectedId && leaving.has(inspectedId)) inspectedId = null;

      emit();
      return blockId;
    },

    /** Another version or other values: the nodes of the block are made again from the version. */
    updateBlock(blockId: string, content: BlockContent, skippedVersion?: number) {
      if (readOnly) return;
      flowNodes = flowNodes.map(flowNode =>
        flowNode.id === blockId
          ? {
              ...blockNode(blockId, content, flowNode.position, skippedVersion),
              selected: flowNode.selected,
            }
          : flowNode,
      );
      emit();
    },

    /** The block becomes its nodes, which the pipeline edits as its own: no new version is proposed. */
    detachBlock(blockId: string) {
      if (readOnly) return;
      const block = flowNodes.find(flowNode => flowNode.id === blockId);
      const content = block && blockOf(block);
      if (inspectedId === blockId) inspectedId = null;
      const links = linksOf(flowNodes).filter(link => link.blockId !== blockId);
      rebuild(currentNodes(), links, params.pipelineName());
      if (block && content) {
        // The nodes take the place of the block, laid out in the order of their needs.
        const layout = layoutNodes(content.nodes).nodes;
        const origin = layout.get(content.nodes[0]?.id ?? '') ?? { x: 0, y: 0 };
        flowNodes = flowNodes.map(flowNode => {
          const at = layout.get(flowNode.id);
          if (!at) return flowNode;
          const { x, y } = block.position;
          return { ...flowNode, position: { x: x + at.x - origin.x, y: y + at.y - origin.y } };
        });
        params.places?.moved(flowNodes.filter(flowNode => layout.has(flowNode.id)));
      }
      emit();
    },

    /** `port`: the edges of a renamed port follow it, the edges of a port that goes go too. */
    updateNode(id: string, value: NodeDefinition, port?: PortChange) {
      if (readOnly) return;
      const node = currentNodes().find(other => other.id === id);
      if (port && node) {
        const { from, to } = port;
        if (to === null) dropPortEdges(id, from, definitionOf(node));
        else
          edges = edges.map(edge =>
            edge.source === id && edge.sourceHandle === from
              ? { ...edge, id: edgeId(id, edge.target, to), sourceHandle: to }
              : edge,
          );
      }
      applyToNodes(pipeline.updateNode(currentNodes(), id, value));
    },

    /** A taken or empty id keeps the node usable: it gets a suffix, or keeps its id. */
    renameNode(id: string, desired: string): string {
      const change = pipeline.renameNode(currentNodes(), id, desired);
      if (change.id !== id) applyToNodes(change.nodes, { from: id, to: change.id });
      return change.id;
    },

    removeNode: (id: string) => removeNodes([id]),
    removeNodes,

    /**
     * Opens the side panel on a node, selected on the canvas; `null` closes it. The start node
     * is the pipeline: its name is edited in the header, and its panel shows what starts it,
     * which only a saved pipeline has (`startPanel`). A locked graph opens each node, the start
     * node too, to show it: nothing in it edits a node.
     */
    inspect(id: string | null) {
      const opensStart = locked || (params.startPanel?.() ?? false);
      const next =
        id === START_NODE_ID ? (opensStart ? id : null) : locked || !readOnly ? id : null;
      inspectedId = next;
      flowNodes = flowNodes.map(flowNode =>
        Boolean(flowNode.selected) === (flowNode.id === next)
          ? flowNode
          : { ...flowNode, selected: flowNode.id === next },
      );
    },

    /**
     * The end of a drag. A place is not part of the pipeline, so a locked graph saves it too. Two
     * nodes with one id share one place: that graph saves nothing.
     */
    placesMoved(moved: readonly Pick<FlowNode, 'id' | 'position'>[]) {
      if (!repeated) params.places?.moved(moved);
    },

    /** Lays the graph out again by depth: the same layout as a freshly opened pipeline. */
    arrange() {
      const flow = nodesToFlow(currentNodes(), params.pipelineName(), null, linksOf(flowNodes));
      // eslint-disable-next-line svelte/prefer-svelte-reactivity -- a lookup table local to this call, never state
      const positions = new Map(flow.flowNodes.map(flowNode => [flowNode.id, flowNode.position]));
      flowNodes = flowNodes.map(flowNode => ({
        ...flowNode,
        position: positions.get(flowNode.id) ?? flowNode.position,
      }));
      if (!repeated) params.places?.moved(flowNodes);
    },
  };
};

export type Blueprint = ReturnType<typeof createBlueprint>;
