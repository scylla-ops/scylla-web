import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { contextStore } from '@platform/context';
import { render } from '@test/render.ts';
import type { DashboardPeriodState } from '../../dashboard-period.state.svelte.ts';
import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
import SentenceWidget from './SentenceWidget.svelte';

const loaded = (data: unknown) => ({ data, isPending: false, isError: false, refetch: vi.fn() });
const failed = (data?: unknown) => ({ data, isPending: false, isError: true, refetch: vi.fn() });

/** The parts of the state of the dashboard that the widget reads: nothing is open. */
const widgets = (overrides: Record<string, unknown> = {}) => ({
  liveJobs: [],
  pipelines: new Map(),
  pipelineItems: [],
  canReadPipelines: true,
  canReadJobs: true,
  attentionLocked: false,
  runners: loaded([]),
  summaries: loaded({ items: [] }),
  live: loaded([]),
  attention: loaded({ items: [], openCount: 0 }),
  ...overrides,
});

const period = { timeZone: 'UTC' } as unknown as DashboardPeriodState;

const show = (state: ReturnType<typeof widgets>) => {
  const props = { widgets: state as unknown as DashboardWidgets, period };
  return render(SentenceWidget, props);
};

beforeEach(() => {
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
});

describe('SentenceWidget', () => {
  it('says that all is clear when the items loaded and none is open', () => {
    show(widgets());

    expect(screen.getByText('All clear.')).toBeInTheDocument();
  });

  it.each([
    ['the first load of the items failed', failed()],
    ['a refresh of the items failed', failed({ items: [], openCount: 0 })],
  ])('shows the error, and not that all is clear, when %s', (_, attention) => {
    show(widgets({ attention }));

    expect(screen.queryByText('All clear.')).not.toBeInTheDocument();
    expect(screen.getByText('Could not load')).toBeInTheDocument();
  });

  it('keeps the count when a refresh fails: it does not say that all is clear', () => {
    show(widgets({ attention: failed({ items: [], openCount: 2 }) }));

    expect(screen.getByText('2 things')).toBeInTheDocument();
    expect(screen.queryByText('Could not load')).not.toBeInTheDocument();
  });

  it('is locked when the server refuses the items, and names no permission of another list', () => {
    show(widgets({ attention: failed(), attentionLocked: true }));

    expect(screen.queryByText('All clear.')).not.toBeInTheDocument();
    expect(screen.getByText('You cannot see this data')).toBeInTheDocument();
    expect(
      screen.getByText('You do not have the permission to read this data.'),
    ).toBeInTheDocument();
  });

  it('reads again each list that failed, and only these, with Retry', async () => {
    const state = widgets({ attention: failed(), live: failed() });
    show(state);

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(state.attention.refetch).toHaveBeenCalledOnce();
    expect(state.live.refetch).toHaveBeenCalledOnce();
    expect(state.summaries.refetch).not.toHaveBeenCalled();
  });
});
