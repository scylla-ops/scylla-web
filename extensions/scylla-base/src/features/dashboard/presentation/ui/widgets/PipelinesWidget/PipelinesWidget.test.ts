import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/svelte';
import { contextStore } from '@platform/context';
import { render } from '@test/render.ts';
import type { PipelineSummary } from '@base/features/pipeline';
import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
import PipelinesWidget from './PipelinesWidget.svelte';

const summary = (id: string, name: string): PipelineSummary => ({
  id,
  name,
  projectId: 'project-1',
  projectName: 'backend',
  recent: [],
  completed: 4,
  failed: 1,
  medianDuration: 90,
  health: 'green',
  live: null,
  triggerKinds: ['push'],
  nextFire: null,
});

/** The parts of the state of the dashboard that the widget reads. */
const widgets = (items: PipelineSummary[]) =>
  ({
    pipelineItems: items,
    projectIds: ['project-1'],
    canReadPipelines: true,
    summaries: { isPending: false, isError: false, refetch: () => Promise.resolve() },
  }) as unknown as DashboardWidgets;

beforeEach(() => {
  contextStore.setState({
    workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' },
    project: { id: null, name: null },
    pipeline: { id: null, name: null },
  });
});

describe('PipelinesWidget', () => {
  it('draws the pipelines in the compact form of the table of the app', () => {
    const { container } = render(PipelinesWidget, {
      widgets: widgets([summary('p1', 'build-api'), summary('p2', 'deploy-web')]),
      size: 'm',
    });

    const table = container.querySelector('[data-part="pipelines-table"]');
    expect(table).toHaveAttribute('data-slot', 'table');
    expect(table).toHaveAttribute('data-density', 'compact');
    expect(screen.getByRole('columnheader', { name: 'Pipeline' })).toHaveAttribute(
      'data-slot',
      'table-head',
    );
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(screen.getByRole('link', { name: /build-api/ })).toBeInTheDocument();
  });

  it('leaves out the runs first, then the median: a widget of 425 px keeps the median', () => {
    render(PipelinesWidget, { widgets: widgets([summary('p1', 'build-api')]), size: 'm' });

    const hidesBelow = (cells: HTMLElement[]) =>
      cells.map(cell => /@max-(\w+):hidden/.exec(cell.className)?.[1]);
    const columns = [undefined, undefined, 'md', undefined, 'sm'];
    expect(hidesBelow(screen.getAllByRole('columnheader'))).toEqual(columns);
    expect(hidesBelow(screen.getAllByRole('cell'))).toEqual(columns);
  });
});
