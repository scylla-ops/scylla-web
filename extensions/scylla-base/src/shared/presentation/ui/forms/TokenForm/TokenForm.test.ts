import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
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
      projectsFailure: { message: 'The projects did not load', retrying: false, onRetry },
    });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveAttribute('data-size', 'compact');
    expect(alert).toHaveTextContent('The projects did not load');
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
