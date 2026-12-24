import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import { onlineManager } from '@tanstack/query-core';
import { getQueryClient } from '@scylla/core-sdk';
import { contextStore } from '@platform/context';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import type { DashboardPeriodState } from '@base/features/dashboard/presentation/ui/dashboard-period.state.svelte.ts';
import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
import NeedsYouWidget from '../NeedsYouWidget/NeedsYouWidget.svelte';
import RankingWidget from '../RankingWidget/RankingWidget.svelte';
import RightNowWidget from '../RightNowWidget/RightNowWidget.svelte';

const WIDGETS = resolve(import.meta.dirname, '..');

/** The sentence is a health sentence: it does not come from old data. */
const SHOWS_A_FAILED_REFRESH = ['SentenceWidget.svelte'];

const widgets = (live: Record<string, unknown>, liveJobs: unknown[] = []) =>
  ({
    liveJobs,
    pipelines: new Map(),
    canReadJobs: true,
    runners: { data: [] },
    live: { isPending: false, isError: true, refetch: () => Promise.resolve(), ...live },
  }) as unknown as DashboardWidgets;

let teardown: Array<() => void> = [];

afterEach(() => {
  teardown.forEach(restore => restore());
  teardown = [];
});

beforeEach(() => {
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
});

describe('a widget whose read fails', () => {
  it('keeps its data when a refresh fails', () => {
    const job = {
      id: 'job-1',
      pipelineId: 'p-1',
      status: 'running',
      createdAt: new Date().toISOString(),
      nodeExecutions: [],
    };
    render(RightNowWidget, { widgets: widgets({ data: [job] }, [job]) });

    expect(document.querySelector('[data-part="right-now"]')).toBeInTheDocument();
    expect(screen.queryByText('Could not load')).not.toBeInTheDocument();
  });

  it.each(['xs', 's', 'm', 'l'] as const)(
    'does not say from old data that nothing runs (%s)',
    size => {
      render(RightNowWidget, { widgets: widgets({ data: [] }), size });

      expect(screen.queryByText('Nothing runs now.')).not.toBeInTheDocument();
      expect(screen.getByText('Could not load')).toBeInTheDocument();
    },
  );

  it('says that the network is off, with no retry and no skeleton', () => {
    onlineManager.setOnline(false);
    teardown.push(() => onlineManager.setOnline(true));
    const live = { data: undefined, isPending: true, isError: false, fetchStatus: 'paused' };
    render(RightNowWidget, { widgets: widgets(live) });

    expect(screen.getByText("You're offline")).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('does not say from old items that nothing needs the person', () => {
    const attention = {
      data: { items: [], openCount: 0 },
      isPending: false,
      isError: true,
      refetch: vi.fn(),
    };
    const widgets = { attention, attentionLocked: false } as unknown as DashboardWidgets;
    render(NeedsYouWidget, { widgets });

    expect(screen.queryByText('All clear')).not.toBeInTheDocument();
    expect(screen.getByText('Could not load')).toBeInTheDocument();
  });

  it('does not say from old figures that no pipeline fails', async () => {
    const getStats = vi.fn().mockResolvedValue({ groups: [] });
    const cache = withQueryClient();
    teardown = [cache.restore, withRegistry({ jobs: { jobsRepository: { getStats } } })];
    const period = { period: { kind: '7d' } } as unknown as DashboardPeriodState;
    const widgets = {
      workspaceId: 'ws-1',
      projectIds: [],
      canReadJobs: true,
      pipelines: new Map(),
      periodScope: { scope: ['7d'], range: () => ({ from: new Date(), to: null }) },
    } as unknown as DashboardWidgets;
    render(RankingWidget, { metric: 'failing', period, widgets });
    expect(await screen.findByText('No failure')).toBeInTheDocument();
    getStats.mockRejectedValue(new Error('down'));

    await getQueryClient().refetchQueries();

    expect(await screen.findByText('Could not load')).toBeInTheDocument();
    expect(screen.queryByText('No failure')).not.toBeInTheDocument();
  });

  it('shows the error with no data', () => {
    render(RightNowWidget, { widgets: widgets({ data: undefined }) });

    expect(screen.getByText('Could not load')).toBeInTheDocument();
    expect(screen.queryByText('Nothing runs now.')).not.toBeInTheDocument();
  });

  it('has the same rule in each widget', () => {
    const files = readdirSync(WIDGETS, { recursive: true, encoding: 'utf8' }).filter(
      file =>
        file.endsWith('Widget.svelte') && !SHOWS_A_FAILED_REFRESH.some(name => file.endsWith(name)),
    );
    const branches = files.flatMap(file =>
      [...readFileSync(join(WIDGETS, file), 'utf8').matchAll(/\berror=\{([^}]*)\}/g)].map(
        match => ({ file, isRule: match[1].startsWith('isLoadFailed(') }),
      ),
    );

    expect(branches.length).toBeGreaterThan(10);
    expect(branches.filter(branch => !branch.isRule)).toEqual([]);
  });
});
