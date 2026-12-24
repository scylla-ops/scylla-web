import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/svelte';
import { contextStore } from '@platform/context';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import type { DashboardPeriodState } from '@base/features/dashboard/presentation/ui/dashboard-period.state.svelte.ts';
import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
import RunnerWidget from '../RunnerWidget/RunnerWidget.svelte';
import SchedulesWidget from '../SchedulesWidget/SchedulesWidget.svelte';
import WebhooksWidget from '../WebhooksWidget/WebhooksWidget.svelte';

const ready = (data: unknown) => ({ data, isPending: false, isError: false });
/** The parts of the state of the dashboard that a widget reads. */
const widgetsWith = (parts: Record<string, unknown>) => parts as unknown as DashboardWidgets;
const place = { pipelineId: 'p-1', pipelineName: 'deploy', projectId: 'pr-1', projectName: 'web' };

let teardown: Array<() => void> = [];

beforeEach(() => {
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
});

afterEach(() => {
  teardown.forEach(restore => restore());
  teardown = [];
});

/** The small sizes have no room for the end of the header: the content gives the status. */
describe('a small widget with a problem', () => {
  it.each(['xs', 's'] as const)('gives the number of deliveries that failed, with its word (%s)', size => {
    const deliveries = ready({
      delivered: 41,
      failed: 3,
      hours: [],
      connections: [],
      triggers: [{ id: 't-1', name: 'Release', ...place, delivered: 41, failed: 3, lastReceivedAt: '' }],
    });
    render(WebhooksWidget, { widgets: widgetsWith({ deliveries }), size });

    const content = document.querySelector('[data-part="widget-content"]')!;
    const problems = content.querySelectorAll('[data-part="problem-count"]');
    // The figure of the widget, and the row of the trigger in `s`.
    expect(problems).toHaveLength(size === 'xs' ? 1 : 2);
    for (const problem of problems) {
      expect(problem).toHaveTextContent('3 failed');
      expect(problem).toHaveAttribute('title', '3 failed');
      expect(problem.querySelector('svg')).toBeInTheDocument();
    }
  });

  it.each(['xs', 's'] as const)('gives the number of problems of the schedules (%s)', size => {
    const schedules = ready({
      fires: [],
      triggers: [
        { id: 't-1', name: 'Nightly', ...place, upcoming: [], lastState: 'error', failedFires: 1, missedTimes: 1 },
      ],
    });
    render(SchedulesWidget, { widgets: widgetsWith({ schedules }), size });

    expect(document.querySelector('[data-part="problem-count"]')).toHaveTextContent('2 problems');
  });

  it.each(['xs', 's'] as const)('says in words that a runner is offline (%s)', size => {
    const cache = withQueryClient();
    const never = () => new Promise(() => {});
    teardown = [
      cache.restore,
      withRegistry({
        apps: { appRepository: { runnerStats: never, listJobs: never } },
        dashboard: { runnerMetricsRepository: { lastDay: never } },
      }),
    ];
    const runner = { id: 'a1', name: 'mac-mini', connected: false, runningJobs: 0, lastSeenAt: '' };
    const widgets = widgetsWith({
      runners: ready([runner]),
      live: ready([]),
      pipelines: new Map(),
      canReadRunners: true,
    });
    const period = {
      period: { kind: '7d' },
      rangeAt: () => ({ from: new Date(), to: null, bucket: 'day' }),
    } as unknown as DashboardPeriodState;
    // `target` is also an option of `mount`: the props need their own key.
    render(RunnerWidget, { props: { widgets, period, target: 'a1', size } });

    expect(document.querySelector('[data-part="runner"] > :last-child')).toHaveTextContent('offline');
    expect(screen.getByTitle('offline')).toHaveClass('border-[1.5px]');
  });
});
