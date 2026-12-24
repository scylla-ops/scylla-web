import { describe, it, expect, beforeEach, vi } from 'vitest';
import { flushSync } from 'svelte';
import { screen, within } from '@testing-library/svelte';
import { render } from '@test/render.ts';
import type { JobEntity } from '@base/features/jobs/domain/entities/job.entity.ts';
import { DEFAULT_LOG_DISPLAY } from '@base/features/jobs/presentation/ui/jobs-log/log-display-settings.state.svelte.ts';
import JobNodeList from './JobNodeList.svelte';
import type { NodeItem } from './job-log-workspace.state.svelte.ts';

type Entry = { contentRect: { width: number } };

interface FakeObserver {
  notify: (entries: Entry[]) => void;
  nodes: Element[];
}

let observers: FakeObserver[] = [];

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly fake: FakeObserver;
      constructor(callback: (entries: Entry[]) => void) {
        this.fake = { notify: callback, nodes: [] };
        observers.push(this.fake);
      }
      observe = (node: Element) => this.fake.nodes.push(node);
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
});

const job: JobEntity = {
  id: 'job-1',
  pipelineId: 'pipeline-1',
  status: 'completed',
  nodes: [{ id: 'build', kind: 'run', deps: [], ports: [] }],
  nodeExecutions: [],
  createdAt: '',
  updatedAt: '',
};

const items: NodeItem[] = [
  { id: null, name: 'Whole job', state: 'completed', extras: [], duration: 30, bar: null },
  { id: 'build', name: 'build', state: 'completed', extras: [], duration: 30, bar: null },
];

const renderList = () =>
  render(JobNodeList, {
    job,
    items,
    selectedId: null,
    errorCount: () => 0,
    onSelect: vi.fn(),
    display: { current: { ...DEFAULT_LOG_DISPLAY }, set: vi.fn() },
  });

/** Gives the header row of the list this content width, as the browser does at a resize. */
const resizeHeader = (width: number) => {
  const header = screen.getByRole('heading', { name: 'Nodes' }).parentElement!;
  const watching = observers.filter(observer => observer.nodes.includes(header));
  expect(watching).not.toHaveLength(0);
  for (const observer of watching) observer.notify([{ contentRect: { width } }]);
  flushSync();
};

const NAMES = ['List', 'Graph'];

const expectIcons = () => {
  for (const name of NAMES) {
    const toggle = screen.getByRole('radio', { name });
    // The label is hidden: it stays the name of the radio, and is its tooltip.
    expect(toggle).toHaveAttribute('data-hint', name);
    expect(within(toggle).getByText(name)).toHaveClass('sr-only');
  }
};

const expectLabels = () => {
  for (const name of NAMES) {
    const toggle = screen.getByRole('radio', { name });
    expect(toggle).not.toHaveAttribute('data-hint');
    expect(within(toggle).getByText(name)).not.toHaveClass('sr-only');
  }
};

describe('JobNodeList', () => {
  it('shows the labels of the view toggle before the header row is measured', () => {
    renderList();

    expectLabels();
  });

  it('shows the view toggle as icons with tooltips below 210 px of header row', () => {
    renderList();

    resizeHeader(209);

    expectIcons();
  });

  it('shows the labels again, with no tooltip, from 210 px of header row', () => {
    renderList();
    resizeHeader(209);

    resizeHeader(210);

    expectLabels();
  });
});
