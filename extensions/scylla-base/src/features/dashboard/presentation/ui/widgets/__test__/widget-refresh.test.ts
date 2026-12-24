import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { screen } from '@testing-library/svelte';
import { contextStore } from '@platform/context';
import { render } from '@test/render.ts';
import type { DashboardWidgets } from '../dashboard-widgets.state.svelte.ts';
import RightNowWidget from '../RightNowWidget/RightNowWidget.svelte';

const WIDGETS = resolve(import.meta.dirname, '..');

/** The sentence is a health sentence: it does not come from old data. */
const SHOWS_A_FAILED_REFRESH = ['SentenceWidget.svelte'];

const widgets = (live: Record<string, unknown>) =>
  ({
    liveJobs: [],
    pipelines: new Map(),
    canReadJobs: true,
    runners: { data: [] },
    live: { isPending: false, isError: true, refetch: () => Promise.resolve(), ...live },
  }) as unknown as DashboardWidgets;

beforeEach(() => {
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
});

describe('a widget whose read fails', () => {
  it('keeps its data when a refresh fails', () => {
    render(RightNowWidget, { widgets: widgets({ data: [] }) });

    expect(screen.getByText('Nothing runs now.')).toBeInTheDocument();
    expect(screen.queryByText('Could not load')).not.toBeInTheDocument();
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
