import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRawSnippet, tick } from 'svelte';
import { cleanup, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import NoRunnersNotice from './NoRunnersNotice.svelte';

const NONE_CONNECTED = 'No runner is connected.';
const CANNOT_LOOK = 'Jobs wait for a runner.';
/** The permissions to read the list of the runners. */
const LIST = [Permission.LIST_RUNNERS, Permission.LIST_APPS_BY_WORKSPACE];

let teardown: Array<() => void> = [];
let listApps: ReturnType<typeof vi.fn>;
let queryClient: ReturnType<typeof withQueryClient>['queryClient'];
let navigate: ReturnType<typeof installTestNavigator>['navigate'];

const grant = (permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.WORKSPACE,
          scopeId: 'ws-1',
          access: { kind: 'restricted', permissions },
        },
      ],
    },
  });

const children = createRawSnippet(() => ({ render: () => '<span>pipeline-1</span>' }));
const show = (hasPendingJobs = true) => render(NoRunnersNotice, { hasPendingJobs, children });

/** The elements that played a transition since the last clear. */
const animated = () => vi.mocked(Element.prototype.animate).mock.contexts as Element[];

beforeEach(() => {
  listApps = vi.fn().mockResolvedValue([{ id: 'r-1', runner: true, connected: false }]);
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
  const cache = withQueryClient();
  queryClient = cache.queryClient;
  const navigator = installTestNavigator({ pathname: '/acme/jobs' });
  navigate = navigator.navigate;
  teardown = [
    cache.restore,
    navigator.restore,
    withRegistry({ apps: { appsRepository: { listApps } } }),
  ];
});

afterEach(() => {
  cleanup();
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('NoRunnersNotice', () => {
  it.each([
    ['set one up', 'Set up a runner', [...LIST, Permission.CREATE_APP], '/acme/runners/new'],
    ['see them', 'See the runners', LIST, '/acme/runners'],
  ])('leads a person who may %s to the runners', async (_, action, permissions, path) => {
    grant(permissions);
    show();

    expect(await screen.findByText(NONE_CONNECTED)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: action }));
    expect(navigate).toHaveBeenCalledWith(path, undefined);
  });

  it.each([
    ['with no right', []],
    ['who may only create an app', [Permission.CREATE_APP]],
  ])('says only that jobs wait to a person %s: the runners are unknown', (_, permissions) => {
    grant(permissions);
    show();

    expect(screen.getByText(CANNOT_LOOK)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(listApps).not.toHaveBeenCalled();
  });

  it('keeps the id of the pipeline in the line, in place in a narrow header', async () => {
    grant(LIST);
    show();

    const notice = (await screen.findByText(NONE_CONNECTED)).closest('p')!;
    const id = screen.getByText('pipeline-1').parentElement!;
    // One cell of a grid: the notice covers the id, and the line keeps its height.
    for (const part of [notice, id]) expect(part).toHaveClass('col-start-1', 'row-start-1');
    expect(id).toHaveClass('invisible', '@lg/page-header:visible');
  });

  it('shows nothing while the runners load', () => {
    grant(LIST);
    listApps.mockReturnValue(new Promise(() => {}));
    show();

    expect(screen.queryByText(/runner/)).not.toBeInTheDocument();
  });

  it('shows nothing when the runners did not load: no one knows if one is connected', async () => {
    grant(LIST);
    listApps.mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
    show();

    await waitFor(() =>
      expect(queryClient.getQueryCache().getAll()[0]?.state.status).toBe('error'),
    );
    await tick();
    expect(screen.queryByText(/runner/)).not.toBeInTheDocument();
  });

  it.each([
    ['a runner is connected', true, true],
    ['no job waits', false, false],
  ])('shows nothing when %s', async (_, connected, hasPendingJobs) => {
    grant(LIST);
    listApps.mockResolvedValue([{ id: 'r-1', runner: true, connected }]);
    show(hasPendingJobs);

    await waitFor(() => expect(queryClient.getQueryCache().getAll()[0]?.state.data).toBeDefined());
    await tick();
    expect(screen.queryByText(/runner/)).not.toBeInTheDocument();
  });

  it('fades in when the jobs that wait arrive, and out when none waits', async () => {
    grant(LIST);
    const { rerender } = show(false);
    await waitFor(() => expect(listApps).toHaveBeenCalled());
    vi.mocked(Element.prototype.animate).mockClear();

    await rerender({ hasPendingJobs: true, children });
    const notice = (await screen.findByText(NONE_CONNECTED)).parentElement!;
    await waitFor(() => expect(animated()).toContain(notice));

    vi.mocked(Element.prototype.animate).mockClear();
    await rerender({ hasPendingJobs: false, children });
    // The text stays while the notice fades out.
    await waitFor(() => expect(animated()).toContain(notice));
    expect(notice).toHaveTextContent(NONE_CONNECTED);
  });
});
