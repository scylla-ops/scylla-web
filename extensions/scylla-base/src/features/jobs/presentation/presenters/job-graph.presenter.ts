import { MarkerType, type Edge, type Node, type XYPosition } from '@xyflow/svelte';
import { t } from '@scylla/ui/i18n';
import {
  scriptPreview,
  type NodeKind,
} from '@shared/presentation/presenters/node-kind.presenter.ts';
import type {
  JobEntity,
  JobNode,
  JobNodeExecution,
} from '@base/features/jobs/domain/entities/job.entity.ts';
import {
  ERROR_PORT,
  jobPath,
  needKey,
  type NeedState,
  type SkipReason,
} from './job-path.presenter.ts';
import { jobLogMessages } from '../messages/job-log.messages.ts';

/** The sizes of the cards of the editor: a head, a line of code, then a row for each named port. */
export const JOB_NODE = { width: 220, startWidth: 180, head: 54, code: 34, portRow: 20 } as const;
const COLUMN_GAP = 72;
const ROW_GAP = 40;

/** The card of the whole job, before its first nodes. The id of a node has no `#`. */
export const START_NODE_ID = '#job';

/** A source handle: no port, a port of a switch (`chosen` when it opened), or `error`. */
export interface JobNodeOutput {
  port?: string;
  error?: true;
  chosen?: boolean;
}

export type JobGraphNodeData = {
  node: JobNode;
  execution?: JobNodeExecution;
  /** Why the node did not run, when it was skipped. */
  reason?: SkipReason;
  outputs: JobNodeOutput[];
};

export type JobFlowNode = Node<JobGraphNodeData, 'jobNode'>;
export type JobStartFlowNode = Node<{ status: JobEntity['status'] }, 'startNode'>;

/** A step newer than this build shows as a command, with no code. */
export const nodeKindOf = ({ kind, step }: JobNode): NodeKind => {
  if (kind !== 'run') return kind;
  return step?.shell ? 'script' : 'exec';
};

/** The name of the kind, as the editor gives it: `bash` and `sh` are names, not words. */
export const nodeKindLabel = ({ kind, step }: JobNode): string => {
  if (kind === 'run') return step?.shell ?? t(jobLogMessages.kindCommand);
  return t(kind === 'switch' ? jobLogMessages.kindSwitch : jobLogMessages.kindMerge);
};

/** One line of what the node runs. */
export const nodeCode = ({ step }: JobNode): string => {
  if (!step) return '';
  return step.shell ? scriptPreview(step.code) : step.code;
};

/** A switch shows each port; a node that runs a step shows `error` when a need names it. */
const outputsOf = (
  node: JobNode,
  execution: JobNodeExecution | undefined,
  errorUsed: boolean,
): JobNodeOutput[] => {
  if (node.kind === 'switch')
    return node.ports.map(port => ({ port, chosen: !!execution?.ports.includes(port) }));
  return node.kind === 'run' && errorUsed ? [{}, { port: ERROR_PORT, error: true }] : [{}];
};

const heightOf = ({ node, outputs }: JobGraphNodeData) =>
  JOB_NODE.head +
  (nodeCode(node) ? JOB_NODE.code : 0) +
  outputs.filter(output => output.port).length * JOB_NODE.portRow;

/** How many nodes run before each one, on the longest path. A loop is cut where it closes. */
const depthsOf = (nodes: JobNode[]): Map<string, number> => {
  const byId = new Map(nodes.map(node => [node.id, node]));
  const depths = new Map<string, number>();
  const onPath = new Set<string>();
  const depthOf = (node: JobNode): number => {
    const known = depths.get(node.id);
    if (known !== undefined) return known;
    onPath.add(node.id);
    let depth = 0;
    for (const { node: id } of node.deps) {
      const parent = byId.get(id);
      if (parent && !onPath.has(id)) depth = Math.max(depth, depthOf(parent) + 1);
    }
    onPath.delete(node.id);
    depths.set(node.id, depth);
    return depth;
  };
  for (const node of nodes) depthOf(node);
  return depths;
};

/** Where a node waits for a port of a switch: the place of that port. -1 for no such need. */
const portRank = (node: JobNode, byId: Map<string, JobNode>): number => {
  for (const { node: id, port } of node.deps) {
    const source = byId.get(id);
    if (source?.kind === 'switch' && port !== undefined) return source.ports.indexOf(port);
  }
  return -1;
};

/**
 * The automatic layout of the editor: one column for each stage, the nodes of a stage one below
 * the other in the order of the snapshot, the targets of a switch in the order of its ports, and
 * the card of the job in the middle of the tallest column.
 */
const layout = (nodes: JobNode[], heights: Map<string, number>): Map<string, XYPosition> => {
  const depths = depthsOf(nodes);
  const byId = new Map(nodes.map(node => [node.id, node]));
  const columns = new Map<number, JobNode[]>();
  for (const node of nodes) {
    const depth = depths.get(node.id) ?? 0;
    columns.set(depth, [...(columns.get(depth) ?? []), node]);
  }

  const positions = new Map<string, XYPosition>();
  let tallest = 0;
  for (const [depth, column] of columns) {
    const ranks = column.map(node => portRank(node, byId));
    const slots = column.flatMap((_, index) => (ranks[index] >= 0 ? [index] : []));
    const targets = [...slots].sort((a, b) => ranks[a] - ranks[b]).map(index => column[index]);
    const ordered = [...column];
    slots.forEach((slot, index) => (ordered[slot] = targets[index]));

    let y = 0;
    for (const node of ordered) {
      positions.set(node.id, { x: (depth + 1) * (JOB_NODE.width + COLUMN_GAP), y });
      y += (heights.get(node.id) ?? JOB_NODE.head) + ROW_GAP;
    }
    tallest = Math.max(tallest, y - ROW_GAP);
  }
  positions.set(START_NODE_ID, { x: 0, y: (tallest - JOB_NODE.head) / 2 });
  return positions;
};

export interface RunLook {
  border: string;
  /** The light halo round the card. */
  halo: string;
  /** The ring of the card of the open log. */
  ring: string;
  handle: string;
}

/** The card of each state that a run gives. A node that did not run keeps the card of the editor. */
const RUN_LOOKS: Partial<Record<string, RunLook>> = {
  completed: {
    border: 'border-status-passed',
    halo: 'ring-2 ring-status-passed/15',
    ring: 'ring-4 ring-status-passed/35',
    handle: 'border-status-passed!',
  },
  failed: {
    border: 'border-status-failed',
    halo: 'ring-2 ring-status-failed/20',
    ring: 'ring-4 ring-status-failed/35',
    handle: 'border-status-failed!',
  },
  running: {
    border: 'border-status-running/60',
    halo: 'ring-2 ring-status-running/20',
    ring: 'ring-4 ring-status-running/35',
    handle: 'border-status-running!',
  },
};

export const runLookOf = (state: string): RunLook | undefined => RUN_LOOKS[state];

/** An open need is solid and green; a closed one is grey and dashed; one that waits is light. */
const EDGE_COLORS: Record<NeedState, string> = {
  open: 'var(--status-passed)',
  closed: 'var(--input)',
  waiting: 'var(--input)',
};

/** An edge of the editor, in the colour of its state. The one that a running node took moves. */
const edgeLook = (state: NeedState, { error = false, running = false } = {}) => {
  const animated = running && state === 'open';
  const color = animated
    ? 'var(--status-running)'
    : error
      ? 'var(--status-failed)'
      : EDGE_COLORS[state];
  return {
    animated,
    type: 'smoothstep',
    pathOptions: { borderRadius: 14 },
    markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
    style: `stroke: ${color}; stroke-width: 1.5;${state === 'closed' ? ' stroke-dasharray: 5 4;' : ''}`,
  };
};

/** The graph of the job: its nodes in the state of their last run, and the path that it took. */
export const jobGraph = (
  job: JobEntity,
): { nodes: (JobStartFlowNode | JobFlowNode)[]; edges: Edge[] } => {
  if (!job.nodes.length) return { nodes: [], edges: [] };
  const path = jobPath(job.nodes, job.nodeExecutions);
  const executions = new Map(job.nodeExecutions.map(execution => [execution.id, execution]));
  const ids = new Set(job.nodes.map(node => node.id));
  const errorUsed = new Set(
    job.nodes.flatMap(node =>
      node.deps.filter(dep => dep.port === ERROR_PORT).map(dep => dep.node),
    ),
  );

  const data = job.nodes.map((node): JobGraphNodeData => ({
    node,
    execution: executions.get(node.id),
    reason: path.skipped.get(node.id),
    outputs: outputsOf(node, executions.get(node.id), errorUsed.has(node.id)),
  }));
  const heights = new Map(data.map(entry => [entry.node.id, heightOf(entry)]));
  const positions = layout(job.nodes, heights);

  return {
    // The known size: the view fits the graph at the load, before xyflow measures the nodes.
    nodes: [
      {
        id: START_NODE_ID,
        type: 'startNode' as const,
        position: positions.get(START_NODE_ID) ?? { x: 0, y: 0 },
        initialWidth: JOB_NODE.startWidth,
        initialHeight: JOB_NODE.head,
        data: { status: job.status },
      },
      ...data.map(entry => ({
        id: entry.node.id,
        type: 'jobNode' as const,
        position: positions.get(entry.node.id) ?? { x: 0, y: 0 },
        initialWidth: JOB_NODE.width,
        initialHeight: heights.get(entry.node.id),
        data: entry,
      })),
    ],
    edges: job.nodes.flatMap((node): Edge[] => {
      const running = executions.get(node.id)?.state === 'running';
      const needs = node.deps.filter(need => need.node !== node.id && ids.has(need.node));
      if (!needs.length) {
        const state = job.startedAt ? 'open' : 'waiting';
        return [
          {
            id: `${START_NODE_ID}->${node.id}`,
            source: START_NODE_ID,
            target: node.id,
            data: { state },
            ...edgeLook(state, { running }),
          },
        ];
      }
      return needs.map(need => {
        const state = path.needs.get(needKey(node.id, need)) ?? 'waiting';
        const error = need.port === ERROR_PORT && state === 'open';
        return {
          id: needKey(node.id, need),
          source: need.node,
          target: node.id,
          ...(need.port ? { sourceHandle: need.port } : {}),
          data: { state },
          ...edgeLook(state, { error, running }),
        };
      });
    }),
  };
};
