import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { createQuery, getQueryClient } from '@scylla/core-sdk';
import { leaves } from '@test/layout.ts';
import { render, withQueryClient } from '@test/render.ts';
import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
import QuickActionsWidget from './QuickActionsWidget.svelte';

let summaries: Mock<() => Promise<unknown>>;
let schedules: Mock<() => Promise<unknown>>;
let teardown: Array<() => void> = [];

const PIPELINES = { items: [{ id: 'p1', name: 'build-api', projectName: 'backend' }] };
const SCHEDULES = {
  triggers: [
    { id: 't1', name: 'nightly', pipelineId: 'p1', pipelineName: 'build-api', projectId: 'pr-1' },
  ],
};

/** The parts of the state of the dashboard that the widget reads, on real queries. */
const show = ({ canReadPipelines = true } = {}) => {
  let widgets!: DashboardWidgets;
  teardown.push(
    $effect.root(() => {
      widgets = {
        canReadPipelines: true,
        summaries: createQuery(() => ({ queryKey: ['summaries'], queryFn: () => summaries() })),
        schedules: createQuery(() => ({
          queryKey: ['schedules'],
          queryFn: () => schedules(),
          enabled: canReadPipelines,
        })),
      } as unknown as DashboardWidgets;
    }),
  );
  render(QuickActionsWidget, { widgets, size: 'm' });
};

const openPicker = async (name: string) => {
  await userEvent.click(screen.getByRole('button', { name }));
  return screen.findByRole('dialog', { hidden: true });
};

beforeEach(() => {
  summaries = vi.fn<() => Promise<unknown>>().mockResolvedValue(PIPELINES);
  schedules = vi.fn<() => Promise<unknown>>().mockResolvedValue(SCHEDULES);
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
  teardown = [withQueryClient().restore];
});
afterEach(() => {
  teardown.reverse().forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('QuickActionsWidget', () => {
  describe.each([
    {
      action: 'Run pipeline',
      read: () => summaries,
      data: PIPELINES,
      empty: 'No pipelines yet',
      error: "We couldn't load the pipelines",
    },
    {
      action: 'Fire a trigger',
      read: () => schedules,
      data: SCHEDULES,
      empty: 'No cron trigger yet',
      error: "We couldn't load the triggers",
    },
  ])('the list of "$action"', ({ action, read, data, empty, error }) => {
    it('does not look empty while it loads', async () => {
      read().mockReturnValue(new Promise(() => {}));
      show();

      const list = await openPicker(action);

      expect(within(list).getByRole('status', { hidden: true })).toHaveAttribute(
        'aria-label',
        'Loading…',
      );
      expect(within(list).queryByText(new RegExp(empty))).not.toBeInTheDocument();
    });

    it('shows a failure, the same one while it tries again, then the rows', async () => {
      read().mockRejectedValue(new Error('raw text'));
      show();

      const list = await openPicker(action);
      const alert = await within(list).findByRole('alert', { hidden: true });
      expect(alert).toHaveAttribute('data-size', 'compact');
      expect(alert).toHaveTextContent(error);

      let arrive: (value: unknown) => void = () => undefined;
      read().mockReturnValue(new Promise(resolve => (arrive = resolve)));
      const retry = within(alert).getByRole('button', { hidden: true });
      await userEvent.click(retry);
      await waitFor(() => expect(retry).toHaveAttribute('aria-disabled', 'true'));
      expect(within(list).getByRole('alert', { hidden: true })).toBe(alert);

      arrive(data);
      expect(await within(list).findByText('build-api')).toBeInTheDocument();
      expect(leaves(alert)).toBe(true);
    });

    it('keeps the rows when a refresh fails', async () => {
      show();
      const list = await openPicker(action);
      const row = await within(list).findByText('build-api');
      read().mockRejectedValue(new Error('raw text'));

      await getQueryClient().refetchQueries();

      expect(within(list).getByText('build-api')).toBe(row);
      expect(within(list).queryByRole('alert', { hidden: true })).not.toBeInTheDocument();
    });
  });

  it('does not wait for triggers that this user cannot read', async () => {
    show({ canReadPipelines: false });

    const list = await openPicker('Fire a trigger');

    expect(within(list).queryByRole('status', { hidden: true })).not.toBeInTheDocument();
    expect(schedules).not.toHaveBeenCalled();
  });
});
