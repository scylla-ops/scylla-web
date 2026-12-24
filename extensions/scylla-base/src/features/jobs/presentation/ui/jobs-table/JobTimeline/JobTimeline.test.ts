import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findFloating, render } from '@test/render.ts';
import type {
  JobNodeExecution,
  NodeExecutionState,
} from '@base/features/jobs/domain/entities/job.entity.ts';
import JobTimeline from './JobTimeline.svelte';

const node = (overrides: Partial<JobNodeExecution> = {}): JobNodeExecution => ({
  id: 'build',
  state: 'completed',
  attempts: 1,
  maxAttempts: 1,
  ports: [],
  ...overrides,
});

const many = (count: number, state: NodeExecutionState = 'completed') =>
  Array.from({ length: count }, (_, index) => node({ id: `node-${index}`, state }));

describe('JobTimeline', () => {
  it('shows a "no nodes" empty state', () => {
    render(JobTimeline, { nodeExecutions: [] });
    expect(screen.getByText('No nodes')).toBeInTheDocument();
  });

  it('below the collapse threshold, shows one segment per node', () => {
    render(JobTimeline, { nodeExecutions: many(3), onSelectNode: vi.fn() });

    expect(screen.getByRole('button', { name: 'Node node-0' })).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });

  it('past the threshold, groups nodes into one segment per status', () => {
    render(JobTimeline, {
      nodeExecutions: [...many(10, 'completed'), ...many(2, 'failed')],
      onSelectNode: vi.fn(),
    });

    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.getByRole('button', { name: '10 Success nodes' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '2 Failed nodes' })).toBeInTheDocument();
  });

  it('shows the node count on a group wide enough to hold it', () => {
    render(JobTimeline, { nodeExecutions: many(11), onSelectNode: vi.fn() });
    expect(screen.getByText('11')).toBeInTheDocument();
  });

  it.each([
    [11, '@min-[12px]:inline'],
    [120, '@min-[18px]:inline'],
    [1200, '@min-[24px]:inline'],
  ])('draws the count %i only in a group that holds it, and names the group with it', (count, fits) => {
    render(JobTimeline, { nodeExecutions: many(count), onSelectNode: vi.fn() });

    const group = screen.getByRole('button', { name: `${count} Success nodes` });
    expect(group).toHaveClass('@container');
    expect(screen.getByText(String(count))).toHaveClass('hidden', fits);
  });

  it.each([
    ['buttons', vi.fn()],
    ['plain bars', undefined],
  ])(
    'lets the groups shrink under 18 px, so each status stays in the row (%s)',
    (_, onSelectNode) => {
      const { container } = render(JobTimeline, {
        nodeExecutions: [
          ...many(7),
          ...(['failed', 'cancelled', 'running', 'pending'] as const).map(state => node({ state })),
        ],
        onSelectNode,
      });

      const groups = [...container.querySelectorAll<HTMLElement>('[style*="min-width"]')];
      // The DOM writes the rule in its own form: read it back from an element too.
      const rule = document.createElement('div');
      rule.style.minWidth = 'min(18px, calc((100% - 8px) / 5))';
      expect(rule.style.minWidth).toContain('min(18px');
      expect(groups.map(group => group.style.minWidth)).toEqual(Array(5).fill(rule.style.minWidth));
    },
  );

  it('clicking a node segment reports that node', async () => {
    const onSelectNode = vi.fn();
    render(JobTimeline, { nodeExecutions: many(3), onSelectNode });

    await userEvent.click(screen.getByRole('button', { name: 'Node node-1' }));

    expect(onSelectNode).toHaveBeenCalledWith('node-1');
  });

  it('a grouped segment stands for several nodes, so it reports none', async () => {
    const onSelectNode = vi.fn();
    render(JobTimeline, { nodeExecutions: many(11), onSelectNode });

    await userEvent.click(screen.getByRole('button', { name: '11 Success nodes' }));

    expect(onSelectNode).toHaveBeenCalledWith();
  });

  it('renders plain bars, not buttons, when there is nowhere to select to', () => {
    render(JobTimeline, { nodeExecutions: many(3) });
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it("shows a finished node's duration in its tooltip", async () => {
    render(JobTimeline, {
      nodeExecutions: [
        node({
          startedAt: '2026-01-01T00:00:00.000Z',
          finishedAt: '2026-01-01T00:00:30.000Z',
        }),
      ],
      onSelectNode: vi.fn(),
    });

    await userEvent.hover(screen.getByRole('button', { name: 'Node build' }));
    const tooltip = await findFloating('tooltip');

    expect(tooltip).toHaveTextContent('Duration: 30 s');
  });

  it('shows no duration line for a node that has not started', async () => {
    render(JobTimeline, {
      nodeExecutions: [node({ state: 'pending' })],
      onSelectNode: vi.fn(),
    });

    await userEvent.hover(screen.getByRole('button', { name: 'Node build' }));
    const tooltip = await findFloating('tooltip');

    expect(tooltip).not.toHaveTextContent('Duration:');
    expect(tooltip).toHaveTextContent('State: Pending');
  });
});
