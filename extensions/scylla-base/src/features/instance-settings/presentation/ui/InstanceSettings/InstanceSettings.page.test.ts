import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { toast } from 'svelte-sonner';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { getQueryClient } from '@scylla/core-sdk';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import InstanceSettingsPage from './InstanceSettings.page.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

let teardown: Array<() => void> = [];
let repository: Record<string, ReturnType<typeof vi.fn>>;

const setUp = (
  personalTokensEnabled: boolean,
  activePersonalTokens = 14,
  access: unknown = { kind: 'fullControl' },
) => {
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access }],
    },
  } as never);
  repository = {
    get: vi.fn().mockResolvedValue({
      personalTokensEnabled,
      activePersonalTokens,
      workspaceLimit: 1,
      pendingJobsLimit: 30,
    }),
    setWorkspaceLimit: vi.fn((workspaceLimit: number) =>
      Promise.resolve({
        personalTokensEnabled,
        activePersonalTokens,
        workspaceLimit,
        pendingJobsLimit: 30,
      }),
    ),
    setPendingJobsLimit: vi.fn((pendingJobsLimit: number) =>
      Promise.resolve({
        personalTokensEnabled,
        activePersonalTokens,
        workspaceLimit: 1,
        pendingJobsLimit,
      }),
    ),
    setPersonalTokens: vi.fn((enabled: boolean) =>
      Promise.resolve({ personalTokensEnabled: enabled, activePersonalTokens }),
    ),
  };
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withRegistry({
      'instance-settings': { instanceSettingsRepository: repository },
      user: { userRepository: {} },
    }),
  ];
  render(InstanceSettingsPage);
};

const theSwitch = () => screen.findByRole('switch', { name: 'Personal tokens' });

/** The section of a limit, found by the label of its number field. */
const limitSection = async (name: string) => within(await screen.findByRole('region', { name }));

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('InstanceSettingsPage', () => {
  it('names what did not load when there is no data', async () => {
    setUp(true);
    repository.get.mockRejectedValue(new Error('raw text'));
    await getQueryClient().resetQueries();

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't load the settings");
  });

  it('keeps the page and the number that is not saved when a refresh fails', async () => {
    setUp(true);
    const input = (await limitSection('Workspaces per user')).getByLabelText('Workspaces per user');
    await userEvent.clear(input);
    await userEvent.type(input, '7');
    repository.get.mockRejectedValue(new Error('raw text'));

    await getQueryClient().refetchQueries();

    expect(repository.get).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(document.body).toContainElement(input);
    expect(input).toHaveValue(7);
  });

  it('saves the limit of the workspaces, and only a new valid number', async () => {
    setUp(true);
    const user = userEvent.setup();

    const section = await limitSection('Workspaces per user');
    const input = section.getByLabelText('Workspaces per user');
    const save = section.getByRole('button', { name: 'Save' });
    expect(input).toHaveValue(1);

    await user.click(save);
    expect(toast.info).toHaveBeenCalledWith('No changes to save.', { id: 'no-changes' });

    await user.clear(input);
    await user.click(save);
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveAccessibleDescription('Type a whole number from 0 to 999999999.');
    expect(repository.setWorkspaceLimit).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, '3');
    await user.click(save);

    await waitFor(() => expect(repository.setWorkspaceLimit).toHaveBeenCalledWith(3));
    await waitFor(() => expect(save).not.toHaveAttribute('aria-disabled'));
    expect(repository.setPendingJobsLimit).not.toHaveBeenCalled();
  });

  it('saves the limit of the waiting jobs of a pipeline, 0 included', async () => {
    setUp(true);
    const user = userEvent.setup();

    const section = await limitSection('Waiting jobs per pipeline');
    const input = section.getByLabelText('Waiting jobs per pipeline');
    const save = section.getByRole('button', { name: 'Save' });
    expect(input).toHaveValue(30);

    await user.clear(input);
    await user.type(input, '0');
    await user.click(save);

    await waitFor(() => expect(repository.setPendingJobsLimit).toHaveBeenCalledWith(0));
    await waitFor(() => expect(input).toHaveValue(0));
    expect(repository.setWorkspaceLimit).not.toHaveBeenCalled();
  });

  it('shows the state of the personal tokens', async () => {
    setUp(true);

    expect(await theSwitch()).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('heading', { name: 'API access' })).toBeInTheDocument();
  });

  it('asks before it turns the tokens off, with the number of tokens that stop', async () => {
    setUp(true);
    const user = userEvent.setup();

    await user.click(await theSwitch());
    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByText('Turn off personal tokens?')).toBeInTheDocument();
    expect(within(confirm).getByText(/14 tokens stop working immediately/)).toBeInTheDocument();
    expect(repository.setPersonalTokens).not.toHaveBeenCalled();

    await user.click(within(confirm).getByRole('button', { name: 'Turn off' }));

    await waitFor(() => expect(repository.setPersonalTokens).toHaveBeenCalledWith(false));
    await waitFor(async () => expect(await theSwitch()).toHaveAttribute('aria-checked', 'false'));
  });

  it('keeps the tokens on when the user cancels', async () => {
    setUp(true);
    const user = userEvent.setup();

    await user.click(await theSwitch());
    const confirm = await screen.findByRole('alertdialog');
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));

    expect(repository.setPersonalTokens).not.toHaveBeenCalled();
    expect(await theSwitch()).toHaveAttribute('aria-checked', 'true');
  });

  it('turns the tokens on with no confirmation', async () => {
    setUp(false);
    const user = userEvent.setup();

    await user.click(await theSwitch());

    await waitFor(() => expect(repository.setPersonalTokens).toHaveBeenCalledWith(true));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('InstanceSettingsPage without the right', () => {
  it('locks the switch', async () => {
    setUp(true, 14, { kind: 'restricted', permissions: [Permission.READ_USER] });

    expect(await theSwitch()).toBeDisabled();
  });
});
