import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { tick } from 'svelte';
import { cleanup, screen, waitFor } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import NoRunnersBanner from './NoRunnersBanner.svelte';

const NONE_CONNECTED = 'Jobs are waiting and no runner is connected.';
const CANNOT_LOOK = 'Jobs are waiting. Ask an admin whether a runner is connected.';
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

describe('NoRunnersBanner', () => {
  it('says that no runner is connected when a job waits, and leads to the runners', async () => {
    grant(LIST);
    render(NoRunnersBanner, { hasPendingJobs: true });

    expect(await screen.findByText(NONE_CONNECTED)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Set up a runner/ }));
    expect(navigate).toHaveBeenCalled();
  });

  it('tells a person who may not list the runners to ask an admin, with no button', () => {
    grant([]);
    render(NoRunnersBanner, { hasPendingJobs: true });

    expect(screen.getByText(CANNOT_LOOK)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(listApps).not.toHaveBeenCalled();
  });

  it('shows nothing while the runners load', () => {
    grant(LIST);
    listApps.mockReturnValue(new Promise(() => {}));
    render(NoRunnersBanner, { hasPendingJobs: true });

    expect(screen.queryByText(/Jobs are waiting/)).not.toBeInTheDocument();
  });

  it('shows nothing when the runners did not load: no one knows if one is connected', async () => {
    grant(LIST);
    listApps.mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
    render(NoRunnersBanner, { hasPendingJobs: true });

    await waitFor(() =>
      expect(queryClient.getQueryCache().getAll()[0]?.state.status).toBe('error'),
    );
    await tick();
    expect(screen.queryByText(/Jobs are waiting/)).not.toBeInTheDocument();
  });

  it.each([
    ['a runner is connected', true, true],
    ['no job waits', false, false],
  ])('shows nothing when %s', async (_, connected, hasPendingJobs) => {
    grant(LIST);
    listApps.mockResolvedValue([{ id: 'r-1', runner: true, connected }]);
    render(NoRunnersBanner, { hasPendingJobs });

    await waitFor(() => expect(queryClient.getQueryCache().getAll()[0]?.state.data).toBeDefined());
    await tick();
    expect(screen.queryByText(/Jobs are waiting/)).not.toBeInTheDocument();
  });

  it('unfolds when the jobs that wait arrive, and folds when none waits', async () => {
    grant(LIST);
    const { rerender } = render(NoRunnersBanner, { hasPendingJobs: false });
    await waitFor(() => expect(listApps).toHaveBeenCalled());
    vi.mocked(Element.prototype.animate).mockClear();

    await rerender({ hasPendingJobs: true });
    const banner = (await screen.findByText(NONE_CONNECTED)).parentElement!;
    await waitFor(() => expect(animated()).toContain(banner));

    vi.mocked(Element.prototype.animate).mockClear();
    await rerender({ hasPendingJobs: false });
    // The text stays while the banner folds.
    await waitFor(() => expect(animated()).toContain(banner));
    expect(banner).toHaveTextContent(NONE_CONNECTED);
  });
});
