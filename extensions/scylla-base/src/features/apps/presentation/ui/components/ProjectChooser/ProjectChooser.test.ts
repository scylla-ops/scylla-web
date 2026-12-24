import { describe, it, expect, vi, afterEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getQueryClient } from '@scylla/core-sdk';
import { leaves } from '@test/layout.ts';
import { endTransitions, render, withQueryClient, withRegistry } from '@test/render.ts';
import ProjectChooser from './ProjectChooser.svelte';

let teardown: Array<() => void> = [];
let list: ReturnType<typeof vi.fn>;

const setup = (count: number, someProjects = true, answer?: ReturnType<typeof vi.fn>) => {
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
  render(ProjectChooser, { workspaceId: 'w-1', someProjects, projectIds: [] });
};

afterEach(() => teardown.forEach(restore => restore()));

describe('ProjectChooser', () => {
  it('shows that the projects load, never an empty box', () => {
    setup(0, true, vi.fn().mockReturnValue(new Promise(() => {})));

    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
  });

  it('shows the error in the list box, the same one while it tries again, then the projects', async () => {
    setup(0, true, vi.fn().mockRejectedValue(new Error('raw text')));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(alert).toHaveTextContent("We couldn't load the projects");

    let arrive: (value: unknown) => void = () => undefined;
    list.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(screen.getByRole('alert')).toBe(alert);

    arrive({ items: [{ id: 'p-0', name: 'project-0' }] });
    expect(await screen.findByRole('checkbox', { name: 'project-0' })).toBeInTheDocument();
    expect(leaves(alert)).toBe(true);
  });

  it('keeps the projects when a refresh fails', async () => {
    setup(3);
    const row = await screen.findByRole('checkbox', { name: 'project-0' });
    list.mockRejectedValue(new Error('raw text'));

    await getQueryClient().refetchQueries();

    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('checkbox', { name: 'project-0' })).toBe(row);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('gives two choices as cards, each with its line', () => {
    setup(3, false);

    expect(screen.getByRole('radio', { name: 'All projects' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'All projects' })).toHaveAccessibleDescription(
      'Every project of the workspace, now and later.',
    );
    expect(screen.getByRole('radio', { name: 'Some projects' })).toHaveAccessibleDescription(
      'Only the projects that you choose.',
    );
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('shows the list at once when the user picks some projects', async () => {
    setup(3, false);

    await userEvent.click(screen.getByRole('radio', { name: 'Some projects' }));

    expect(await screen.findByRole('checkbox', { name: 'project-2' })).toBeInTheDocument();
  });

  it('cannot pick some projects in a workspace with no project, and tells why', async () => {
    setup(0, false);
    const some = screen.getByRole('radio', { name: 'Some projects' });

    await waitFor(() => expect(some).toBeDisabled());
    expect(some).toHaveAccessibleDescription('No project in this workspace yet.');
    expect(screen.getByRole('radio', { name: 'All projects' })).not.toBeDisabled();
  });

  it('has no field for a short list', async () => {
    setup(7);

    await screen.findByRole('checkbox', { name: 'project-0' });
    expect(screen.queryByRole('searchbox', { name: 'Find a project' })).not.toBeInTheDocument();
  });

  it('narrows a long list', async () => {
    setup(8);

    await userEvent.type(await screen.findByRole('searchbox', { name: 'Find a project' }), '-7');

    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getByRole('checkbox', { name: 'project-7' })).toBeInTheDocument();
  });

  it('keeps a checked project that the text hides', async () => {
    setup(8);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'project-0' }));
    const field = screen.getByRole('searchbox', { name: 'Find a project' });

    await userEvent.type(field, '-7');
    expect(screen.queryByRole('checkbox', { name: 'project-0' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(screen.getByRole('checkbox', { name: 'project-0' })).toBeChecked();
  });

  it('cancels Enter in the field, because a form can hold it', async () => {
    setup(8);
    const field = await screen.findByRole('searchbox', { name: 'Find a project' });

    const notCancelled = await fireEvent.keyDown(field, { key: 'Enter' });

    expect(notCancelled).toBe(false);
  });

  it('says when no project matches', async () => {
    setup(8);

    const field = await screen.findByRole('searchbox', { name: 'Find a project' });
    endTransitions();
    await userEvent.type(field, 'zzz');

    expect(screen.getByRole('status')).toHaveTextContent('No project matches this search.');
  });
});
