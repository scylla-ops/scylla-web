import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getQueryClient } from '@scylla/core-sdk';
import { leaves } from '@test/layout.ts';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import RolesStep from './RolesStep.svelte';

let teardown: Array<() => void> = [];
let list: ReturnType<typeof vi.fn>;

const setup = async (count: number, answer?: ReturnType<typeof vi.fn>) => {
  list =
    answer ??
    vi.fn().mockResolvedValue({
      items: Array.from({ length: count }, (_, index) => ({
        id: `p-${index}`,
        name: `project-${index}`,
      })),
    });
  const cache = withQueryClient();
  const restore = withRegistry({
    project: {
      projectRepository: {
        getByWorkspaceId: list,
      },
    },
  });
  teardown = [cache.restore, restore];
  render(RolesStep, {
    workspaceId: 'w-1',
    workspaceName: 'Acme',
    name: '',
    icon: { kind: 'default' },
    canSetIcon: false,
    workspaceRole: '',
    projectRoles: {},
  });
  await userEvent.click(screen.getByRole('button', { name: 'Add project roles' }));
};

afterEach(() => teardown.forEach(restore => restore()));

describe('RolesStep', () => {
  it('shows that the projects load, never an empty box', async () => {
    await setup(0, vi.fn().mockReturnValue(new Promise(() => {})));

    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
  });

  it('shows the error in the list box, the same one while it tries again, then the projects', async () => {
    await setup(0, vi.fn().mockRejectedValue(new Error('raw text')));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(alert).toHaveTextContent("We couldn't load the projects");

    let arrive: (value: unknown) => void = () => undefined;
    list.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('alert')).toBe(alert);

    arrive({ items: [{ id: 'p-0', name: 'project-0' }] });
    expect(await screen.findByRole('combobox', { name: 'project-0' })).toBeInTheDocument();
    expect(leaves(alert)).toBe(true);
  });

  it('keeps the projects when a refresh fails', async () => {
    await setup(3);
    const row = await screen.findByRole('combobox', { name: 'project-0' });
    list.mockRejectedValue(new Error('raw text'));

    await getQueryClient().refetchQueries();

    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('combobox', { name: 'project-0' })).toBe(row);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says that the workspace has no project, never an empty box', async () => {
    await setup(0);

    expect(await screen.findByText('No project in this workspace yet.')).toBeInTheDocument();
  });

  it('has no field for a short list', async () => {
    await setup(7);

    await screen.findByRole('combobox', { name: 'project-0' });
    expect(screen.queryByRole('searchbox', { name: 'Find a project' })).not.toBeInTheDocument();
  });

  it('narrows a long list, and says when no project matches', async () => {
    await setup(8);
    const field = await screen.findByRole('searchbox', { name: 'Find a project' });

    await userEvent.type(field, '-7');
    expect(screen.getByRole('combobox', { name: 'project-7' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'project-0' })).not.toBeInTheDocument();

    await userEvent.type(field, 'zzz');
    expect(screen.getByRole('status')).toHaveTextContent('No project matches this search.');
  });

  it('keeps the role of a project that the text hides, and its button clears the text', async () => {
    await setup(8);
    const field = await screen.findByRole('searchbox', { name: 'Find a project' });

    await userEvent.type(field, 'zzz');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(field).toHaveFocus();
    expect(field).toHaveValue('');

    expect(screen.getByRole('combobox', { name: 'project-0' })).toBeInTheDocument();
  });
});
