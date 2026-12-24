import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { contextStore } from '@platform/context';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { getQueryClient } from '@scylla/core-sdk';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import WorkspaceSettingsPage from './WorkspaceSettings.page.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

let teardown: Array<() => void> = [];
let workspaces: Record<string, ReturnType<typeof vi.fn>>;
let listPersonalTokens: ReturnType<typeof vi.fn>;

const setUp = (
  personalTokensEnabled: boolean,
  serverEnabled = true,
  getMine?: ReturnType<typeof vi.fn>,
) => {
  contextStore.setState({ workspace: { id: 'ws-1', name: 'acme', slug: 'acme' } });
  const entity = { id: 'ws-1', name: 'acme', slug: 'acme', personalTokensEnabled, timeZone: 'UTC' };
  workspaces = {
    getById: vi.fn().mockRejectedValue(new Error('down')),
    getMine: getMine ?? vi.fn().mockResolvedValue([entity]),
    setPersonalTokens: vi.fn((_id: string, enabled: boolean) =>
      Promise.resolve({ ...entity, personalTokensEnabled: enabled }),
    ),
    setTimeZone: vi.fn((_id: string, timeZone: string) => Promise.resolve({ ...entity, timeZone })),
  };
  listPersonalTokens.mockResolvedValue({
    tokens: [],
    enabled: serverEnabled,
    refusedWorkspaceIds: [],
  });
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({
      workspace: { workspaceRepository: workspaces },
      user: { userRepository: { listPersonalTokens } },
    }),
  ];
  render(WorkspaceSettingsPage);
};

const theSwitch = () => screen.findByRole('switch', { name: 'Personal tokens in acme' });
const theZone = () =>
  screen.findByRole<HTMLInputElement>('combobox', { name: 'Time zone of acme' });

beforeEach(() => {
  vi.clearAllMocks();
  listPersonalTokens = vi.fn();
});
afterEach(() => teardown.forEach(restore => restore()));

describe('WorkspaceSettingsPage', () => {
  it('shows no switch when nobody knows if the server allows the tokens', async () => {
    listPersonalTokens.mockRejectedValueOnce(new ScyllaError('boom', { code: 'INTERNAL' }));
    setUp(true, false);

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load the personal tokens");
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
    expect(await theZone()).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await theSwitch()).toBeDisabled();
  });

  it('keeps the page when a refresh fails', async () => {
    setUp(true);
    const control = await theSwitch();
    workspaces.getMine.mockRejectedValue(new Error('raw text'));

    await getQueryClient().refetchQueries();

    expect(workspaces.getMine).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await theSwitch()).toBe(control);
  });

  it('keeps the same error state, with a busy button and no skeleton, while "Try again" runs', async () => {
    let answer!: (value: unknown) => void;
    const getMine = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockReturnValueOnce(new Promise(resolve => (answer = resolve)));
    setUp(true, true, getMine);
    const alert = await screen.findByRole('alert');

    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(screen.getByRole('alert')).toBe(alert);
    expect(within(alert).getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(document.querySelector('[data-slot="skeleton"]')).toBeNull();
    answer([
      { id: 'ws-1', name: 'acme', slug: 'acme', personalTokensEnabled: true, timeZone: 'UTC' },
    ]);
    expect(await theSwitch()).toHaveAttribute('aria-checked', 'true');
    expect(getMine).toHaveBeenCalledTimes(2);
  });

  it('shows the error of a workspace of another user that does not load, then the page', async () => {
    const mine = vi.fn().mockResolvedValue([]);
    setUp(true, true, mine);
    const alert = await screen.findByRole('alert');
    expect(document.querySelector('[data-slot="skeleton"]')).toBeNull();

    workspaces.getById.mockResolvedValue({
      id: 'ws-1',
      name: 'acme',
      slug: 'acme',
      personalTokensEnabled: true,
      timeZone: 'UTC',
    });
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await theSwitch()).toBeInTheDocument();
    expect(workspaces.getById).toHaveBeenCalledTimes(2);
    expect(mine).toHaveBeenCalledOnce();
  });

  it('asks before this workspace refuses the tokens', async () => {
    setUp(true);
    const user = userEvent.setup();

    expect(await theSwitch()).toHaveAttribute('aria-checked', 'true');
    await user.click(await theSwitch());
    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByText('Turn off personal tokens in acme?')).toBeInTheDocument();
    expect(workspaces.setPersonalTokens).not.toHaveBeenCalled();

    await user.click(within(confirm).getByRole('button', { name: 'Turn off' }));

    await waitFor(() => expect(workspaces.setPersonalTokens).toHaveBeenCalledWith('ws-1', false));
  });

  it('allows the tokens again with no confirmation', async () => {
    setUp(false);
    const user = userEvent.setup();

    await user.click(await theSwitch());

    await waitFor(() => expect(workspaces.setPersonalTokens).toHaveBeenCalledWith('ws-1', true));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('is off and locked while the server refuses the tokens', async () => {
    setUp(true, false);
    const user = userEvent.setup();

    await waitFor(async () => expect(await theSwitch()).toHaveAttribute('aria-checked', 'false'));
    expect(await theSwitch()).toBeDisabled();
    expect(screen.getByText(/An instance admin turned personal tokens off/)).toBeInTheDocument();

    await user.click(await theSwitch());
    expect(workspaces.setPersonalTokens).not.toHaveBeenCalled();
  });

  it('shows the zone of the workspace, and the zone of the browser as a hint', async () => {
    setUp(true);
    const browser = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const user = userEvent.setup();

    expect((await theZone()).value).toBe('UTC');
    const body = `Statistics for acme use this time zone. Your browser is set to ${browser}.`;
    expect(screen.getByText(body)).toBeInTheDocument();

    await user.click(await theZone());
    const first = (await screen.findAllByRole('option', { hidden: true }))[0];
    expect(first?.textContent.trim()).toBe(`${browser} This browser`);
  });

  it('saves the zone that the user picks', async () => {
    setUp(true);
    const user = userEvent.setup();

    await user.type(await theZone(), 'europe/paris');
    const rows = await screen.findAllByRole('option', { hidden: true });
    expect(rows).toHaveLength(1);
    await user.click(rows[0]);

    await waitFor(() =>
      expect(workspaces.setTimeZone).toHaveBeenCalledWith('ws-1', 'Europe/Paris'),
    );
  });

  describe('the icon at the top', () => {
    afterEach(() => permissionsStore.setState({ permissions: null }));

    it('opens the icon picker for a member who may edit the workspace, and saves the choice', async () => {
      permissionsStore.setState({
        permissions: {
          scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
        },
      });
      setUp(true);
      workspaces.update = vi.fn((id: string) =>
        Promise.resolve({
          id,
          name: 'acme',
          slug: 'acme',
          personalTokensEnabled: true,
          timeZone: 'UTC',
        }),
      );
      const user = userEvent.setup();

      await user.click(await screen.findByRole('button', { name: 'Change the icon…' }));
      const dialog = await screen.findByRole('dialog', { name: 'Workspace icon' });
      await user.click(within(dialog).getByRole('button', { name: 'Color 2' }));
      await user.click(within(dialog).getByRole('button', { name: 'Save' }));

      await waitFor(() =>
        expect(workspaces.update).toHaveBeenCalledWith('ws-1', undefined, undefined, {
          kind: 'glyph',
          name: 'building',
          color: 'chart-2',
        }),
      );
    });

    it('shows the icon with no button to a member who may not edit the workspace', async () => {
      setUp(true);

      await theSwitch();
      expect(document.querySelector('[data-slot="workspace-icon"]')).not.toBeNull();
      expect(screen.queryByRole('button', { name: 'Change the icon…' })).not.toBeInTheDocument();
    });
  });
});
