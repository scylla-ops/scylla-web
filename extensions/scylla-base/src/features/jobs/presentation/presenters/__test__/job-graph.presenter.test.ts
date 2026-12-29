import { describe, it, expect } from 'vitest';
import type { JobEntity, JobNode } from '@base/features/jobs/domain/entities/job.entity.ts';
import {
  JOB_NODE,
  START_NODE_ID,
  jobGraph,
  nodeCode,
  nodeKindLabel,
  nodeKindOf,
  type JobFlowNode,
} from '../job-graph.presenter.ts';

const node = (id: string, deps: JobNode['deps'] = [], kind: JobNode['kind'] = 'run'): JobNode => ({
  id,
  kind,
  deps,
  ports: kind === 'switch' ? ['true', 'false'] : [],
});

const job = (nodes: JobNode[], executions: JobEntity['nodeExecutions'] = []): JobEntity => ({
  id: 'job-1',
  pipelineId: 'p',
  status: 'completed',
  nodes,
  nodeExecutions: executions,
  createdAt: '',
  updatedAt: '',
});

/** The cards of the nodes, without the card of the whole job. */
const cards = (graph: ReturnType<typeof jobGraph>) =>
  graph.nodes.filter((flowNode): flowNode is JobFlowNode => flowNode.type === 'jobNode');

describe('jobGraph', () => {
  const nodes = [
    node('build'),
    node('is-main', [{ node: 'build' }], 'switch'),
    node('cleanup', [{ node: 'is-main', port: 'false' }]),
    node('deploy', [{ node: 'is-main', port: 'true' }]),
    node('notify', [{ node: 'build', port: 'error' }]),
  ];
  const ran = (state: 'completed' | 'skipped' | 'running', id: string, ports: string[] = []) => ({
    id,
    state,
    attempts: 1,
    maxAttempts: 1,
    ports,
  });

  it('draws a closed edge grey and dashed, an open one solid, from the handle of its port', () => {
    const { edges } = jobGraph(
      job(nodes, [
        ran('completed', 'build'),
        ran('completed', 'is-main', ['false']),
        ran('completed', 'cleanup'),
        ran('skipped', 'deploy'),
        ran('skipped', 'notify'),
      ]),
    );
    const deploy = edges.find(edge => edge.target === 'deploy')!;
    const cleanup = edges.find(edge => edge.target === 'cleanup')!;

    expect(deploy).toMatchObject({ sourceHandle: 'true', data: { state: 'closed' } });
    expect(deploy.style).toContain('stroke-dasharray');
    expect(cleanup).toMatchObject({ sourceHandle: 'false', data: { state: 'open' } });
    expect(cleanup.style).not.toContain('stroke-dasharray');
  });

  it('moves only the edge that a running node took', () => {
    const { edges } = jobGraph(
      job(nodes, [
        ran('completed', 'build'),
        ran('completed', 'is-main', ['false']),
        ran('running', 'cleanup'),
      ]),
    );

    expect(edges.filter(edge => edge.animated).map(edge => edge.target)).toEqual(['cleanup']);
  });

  it('marks the chosen ports of a switch, and shows the error port of a node that a need names', () => {
    const flow = cards(jobGraph(job(nodes, [ran('completed', 'is-main', ['true'])])));
    const byId = Object.fromEntries(flow.map(flowNode => [flowNode.id, flowNode.data]));

    expect(byId['is-main'].outputs).toEqual([
      { port: 'true', chosen: true },
      { port: 'false', chosen: false },
    ]);
    expect(byId.build.outputs).toEqual([{}, { port: 'error', error: true }]);
    expect(byId.deploy.outputs).toEqual([{}]);
  });

  it('says why a skipped node did not run', () => {
    const flow = cards(
      jobGraph(
        job(nodes, [
          ran('completed', 'build'),
          ran('completed', 'is-main', []),
          ran('skipped', 'deploy'),
        ]),
      ),
    );
    expect(flow.find(flowNode => flowNode.id === 'deploy')?.data.reason).toBe('not-taken');
  });

  it('lays out one column for each stage, with the targets of a switch in the order of its ports', () => {
    const { nodes: flow } = jobGraph(job(nodes));
    const at = Object.fromEntries(flow.map(flowNode => [flowNode.id, flowNode.position]));

    expect(at.build.x).toBeLessThan(at['is-main'].x);
    expect(at.deploy.x).toBe(at.cleanup.x);
    expect(at.deploy.y).toBeLessThan(at.cleanup.y);
  });

  it('draws 256 nodes, each in its own place', () => {
    const chain = Array.from({ length: 256 }, (_, i) =>
      node(`n${i}`, i % 16 === 0 ? [] : [{ node: `n${i - 1}` }]),
    );
    const graph = jobGraph(job(chain));
    const flow = cards(graph);

    expect(flow).toHaveLength(256);
    // 240 needs, and the 16 first nodes after the card of the job.
    expect(graph.edges).toHaveLength(256);
    expect(new Set(flow.map(({ position }) => `${position.x},${position.y}`)).size).toBe(256);
    expect(Math.max(...flow.map(({ position }) => position.x))).toBe(16 * (JOB_NODE.width + 72));
  });

  it('starts from the card of the job, which the nodes with no need follow', () => {
    const { nodes: flow, edges } = jobGraph(job(nodes));

    expect(flow[0]).toMatchObject({ id: START_NODE_ID, data: { status: 'completed' } });
    expect(edges.filter(edge => edge.source === START_NODE_ID).map(edge => edge.target)).toEqual([
      'build',
    ]);
  });

  it('draws a job with no snapshot node as an empty graph', () => {
    expect(jobGraph(job([]))).toEqual({ nodes: [], edges: [] });
  });
});

describe('the kind and the code of a node', () => {
  const script = {
    ...node('lint'),
    step: { shell: 'bash' as const, code: '#!/bin/bash\nset -e\npnpm lint' },
  };
  const command = { ...node('build'), step: { code: 'pnpm build' } };

  it('tells a script from a command, as the editor does', () => {
    expect([script, command, node('join', [], 'merge')].map(nodeKindOf)).toEqual([
      'script',
      'exec',
      'merge',
    ]);
    expect([script, command].map(nodeKindLabel)).toEqual(['bash', 'command']);
  });

  it('shows the first line that says what the script does', () => {
    expect([script, command, node('newer')].map(nodeCode)).toEqual(['pnpm lint', 'pnpm build', '']);
  });
});
