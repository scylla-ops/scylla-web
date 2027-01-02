import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import { contextStore } from '@platform/context';
import { render, getByHint } from '@test/render.ts';
import type { AppEntity } from '@base/features/apps';
import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
import RunnersWidget from './RunnersWidget.svelte';

const runner = (id: string, name: string, connected = true): AppEntity => ({
  id,
  workspaceId: 'ws-1',
  name,
  runner: true,
  connected,
  lastSeenAt: '2026-12-01T00:00:00.000Z',
  host: {
    version: '0.1.0',
    os: 'linux',
    arch: 'x86_64',
    hostname: `${name}.acme.lan`,
    cpuCount: 8,
    totalMemoryMb: 16384,
    capacity: 4,
    containerRuntime: 'docker',
    protocol: 2,
    build: '',
    features: ['checkout'],
    program: 'scylla-runner',
    programVersion: '0.1.0',
    suggestedLabels: [],
  },
  createdBy: 'rem',
  createdAt: '2026-01-01T00:00:00.000Z',
  runningJobs: 1,
  capacity: 2,
  disabledAt: '',
  compatibility: 'compatible',
  missingFeatures: [],
  labels: [],
  automaticLabels: [],
});

/** The parts of the state of the dashboard that the widget reads. */
const widgets = (runners: AppEntity[]) =>
  ({
    runners: {
      data: runners,
      isPending: false,
      isError: false,
      fetchStatus: 'idle',
      refetch: () => Promise.resolve(),
    },
    slotUsage: { data: undefined },
    stats: { data: undefined },
    canReadRunners: true,
  }) as unknown as DashboardWidgets;

beforeEach(() => {
  contextStore.setState({
    workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' },
    project: { id: null, name: null },
    pipeline: { id: null, name: null },
  });
});

describe('RunnersWidget', () => {
  it('draws the capacity of the runners in the compact form of the table of the app', () => {
    const { container } = render(RunnersWidget, {
      widgets: widgets([runner('a1', 'build-linux-01'), runner('a2', 'mac-mini', false)]),
      size: 'm',
    });

    const table = container.querySelector('[data-part="capacity-table"]');
    expect(table).toHaveAttribute('data-slot', 'table');
    expect(table).toHaveAttribute('data-density', 'compact');
    expect(screen.getByRole('columnheader', { name: 'CPU' })).toHaveAttribute(
      'data-slot',
      'table-head',
    );
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(screen.getByRole('link', { name: 'build-linux-01' })).toBeInTheDocument();
  });

  it('draws the slots of the number in use, and not of the number of the machine', () => {
    render(RunnersWidget, { widgets: widgets([runner('a1', 'build-linux-01')]), size: 'm' });

    const row = screen.getByRole('link', { name: 'build-linux-01' }).closest('tr')!;
    expect(row.querySelectorAll('[data-slot="chart-slot"]')).toHaveLength(2);
  });

  describe('the rows', () => {
    afterEach(() => vi.restoreAllMocks());

    it.each([
      [90, 4],
      [80, 3],
      [40, 1],
    ])('shows only the rows that fit in %i px, never a row cut in two', (height, rows) => {
      vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(height);
      const many = Array.from({ length: 9 }, (_, index) => runner(`a${index}`, `runner-${index}`));

      render(RunnersWidget, { widgets: widgets(many), size: 's' });

      expect(screen.getAllByRole('listitem')).toHaveLength(rows);
    });

    it('tells how many runners are not in the list, with a link to all of them', () => {
      vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(24 * 5);
      const many = Array.from({ length: 9 }, (_, index) => runner(`a${index}`, `runner-${index}`));

      render(RunnersWidget, { widgets: widgets(many), size: 'm' });

      expect(screen.getAllByRole('link', { name: /^runner-/ })).toHaveLength(3);
      expect(screen.getByRole('link', { name: '+ 6 more' })).toHaveAttribute('href', '/acme/runners');
    });
  });

  it.each(['xs', 's'] as const)('opens the runners from the figure, which always shows (%s)', size => {
    render(RunnersWidget, { widgets: widgets([runner('a1', 'build-linux-01')]), size });

    expect(getByHint('Open the runners')).toHaveAttribute('href', '/acme/runners');
    expect(document.querySelector('[data-part="widget-aside"] a')).toBeNull();
  });

  it.each(['m', 'l'] as const)('keeps the link to the runners in the part of the header that always shows (%s)', size => {
    render(RunnersWidget, { widgets: widgets([runner('a1', 'build-linux-01')]), size });

    expect(document.querySelector('[data-part="widget-action"] a')).toHaveAttribute('href', '/acme/runners');
  });

  it('says that no runner is online in the smallest size', () => {
    render(RunnersWidget, { widgets: widgets([runner('a1', 'mac-mini', false)]), size: 'xs' });

    expect(document.querySelector('[data-part="capacity"]')).toHaveTextContent('offline');
  });
});
