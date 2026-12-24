import { describe, it, expect, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render } from '@test/render.ts';
import TokenForm from './TokenForm.svelte';

const setup = async (count: number, more: Record<string, unknown> = {}) => {
  render(TokenForm, {
    name: '',
    expiry: 90,
    preset: 'read_only',
    keys: [],
    someProjects: true,
    projectIds: [],
    projects: Array.from({ length: count }, (_, index) => ({
      id: `p-${index}`,
      name: `project-${index}`,
    })),
    hint: '',
    ...more,
  } as never);
  await userEvent.click(screen.getByRole('button', { name: 'Change' }));
};

describe('TokenForm: projects', () => {
  it('does not say that there is no project while they load', async () => {
    await setup(0, { projects: undefined });

    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
    expect(screen.queryByText('No project yet.')).not.toBeInTheDocument();
  });

  it('shows in the list box that the projects did not load, with a retry', async () => {
    const onRetry = vi.fn();
    await setup(0, {
      projects: undefined,
      projectsFailure: { message: "We couldn't load the projects", retrying: false, onRetry },
    });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(alert).toHaveTextContent("We couldn't load the projects");
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('has no field for a short list', async () => {
    await setup(7);

    await screen.findByRole('checkbox', { name: 'project-0' });
    expect(screen.queryByRole('searchbox', { name: 'Find a project' })).not.toBeInTheDocument();
  });

  it('narrows a long list, and says when no project matches', async () => {
    await setup(8);
    const field = await screen.findByRole('searchbox', { name: 'Find a project' });

    await userEvent.type(field, '-7');
    expect(screen.getByRole('checkbox', { name: 'project-7' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'project-0' })).not.toBeInTheDocument();

    await userEvent.type(field, 'zzz');
    expect(screen.getByRole('status')).toHaveTextContent('No project matches this search.');
  });

  it('keeps a checked project that the text hides', async () => {
    await setup(8);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'project-0' }));
    const field = screen.getByRole('searchbox', { name: 'Find a project' });

    await userEvent.type(field, '-7');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));

    expect(screen.getByRole('checkbox', { name: 'project-0' })).toBeChecked();
  });
});

describe('TokenForm: check, for the submit of the dialog', () => {
  const filled = {
    name: 'ci',
    expiry: 90,
    preset: 'read_only',
    keys: [],
    someProjects: false,
    projectIds: [],
    projects: [{ id: 'p-1', name: 'api' }],
    hint: '',
  };
  const checkOf = (props: Record<string, unknown>) => {
    const { component } = render(TokenForm, { ...filled, ...props } as never);
    return (component as unknown as { check: () => boolean }).check();
  };

  it('is true, with no message, when nothing is missing', () => {
    expect(checkOf({})).toBe(true);
  });

  it('opens the projects when "some projects" has none, and gives them the focus', async () => {
    expect(checkOf({ someProjects: true })).toBe(false);

    expect(await screen.findByText('Choose at least one project.')).toBeInTheDocument();
    const radios = screen.getByRole('radio', { name: 'Some projects' }).closest('[role="radiogroup"]');
    await waitFor(() => expect(radios).toContainElement(document.activeElement as HTMLElement));
    expect(radios).toHaveAccessibleDescription('Choose at least one project.');
  });

  it('opens the actions when the custom choice has none', async () => {
    expect(checkOf({ preset: 'custom' })).toBe(false);

    const actions = await screen.findByRole('group', { name: 'Advanced: choose the actions' });
    expect(actions).toHaveAccessibleDescription('Choose at least one action.');
    await waitFor(() => expect(actions).toContainElement(document.activeElement as HTMLElement));
  });
});
