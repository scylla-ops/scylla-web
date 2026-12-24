import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findFloating, findTooltip, render } from '@test/render.ts';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import JobActions from './JobActions.svelte';

const props = () => ({ jobId: 'job-057-778e', name: '057-778e', onView: vi.fn(), onDelete: vi.fn() });

const grant = (permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        { scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'restricted', permissions } },
      ],
    },
  });

const menuButton = () => screen.getByRole('button', { name: 'Actions for 057-778e' });

const openMenu = async (): Promise<(string | undefined)[]> => {
  await userEvent.click(menuButton());
  const items = await screen.findAllByRole('menuitem', { hidden: true });
  return items.map(item => item.textContent?.trim());
};

beforeEach(() =>
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  }),
);

afterEach(() => permissionsStore.setState({ permissions: null }));

describe('JobActions', () => {
  it('shows View and the menu of the job: an ended job runs again or goes', async () => {
    render(JobActions, { ...props(), onRerun: vi.fn() });

    expect(screen.getAllByRole('button')).toEqual([
      screen.getByRole('button', { name: 'View job 057-778e' }),
      menuButton(),
    ]);
    expect(await openMenu()).toEqual(['Re-run', 'Delete']);
  });

  it('names the item in the main action: the tooltip stays short', async () => {
    render(JobActions, { ...props(), name: '1a2b3c4d' });

    await userEvent.hover(screen.getByRole('button', { name: 'View job 1a2b3c4d' }));

    expect(await findTooltip()).toHaveTextContent(/^View$/);
  });

  it('offers to cancel a job that has not ended, and no re-run', async () => {
    render(JobActions, { ...props(), onCancel: vi.fn() });

    expect(await openMenu()).toEqual(['Cancel the job', 'Delete']);
  });

  it.each([
    ['Re-run', 'onRerun'],
    ['Delete', 'onDelete'],
  ] as const)('runs only its own action from the item %s', async (item, handler) => {
    const handlers = { ...props(), onRerun: vi.fn() };
    render(JobActions, handlers);

    await openMenu();
    await userEvent.click(await findFloating('menuitem', item));

    const called = (['onView', 'onRerun', 'onDelete'] as const).filter(
      key => handlers[key].mock.calls.length > 0,
    );
    expect(called).toEqual([handler]);
  });

  it('opens the job with one click on View', async () => {
    const handlers = props();
    render(JobActions, handlers);

    await userEvent.click(screen.getByRole('button', { name: 'View job 057-778e' }));

    expect(handlers.onView).toHaveBeenCalledOnce();
  });

  it('puts Delete last, after a separator, with the destructive variant', async () => {
    render(JobActions, { ...props(), onRerun: vi.fn() });
    await openMenu();

    const remove = await findFloating('menuitem', 'Delete');
    expect(remove).toHaveAttribute('data-variant', 'destructive');
    expect(remove.previousElementSibling).toHaveAttribute('role', 'separator');
    expect(remove.nextElementSibling).toBeNull();
  });

  it.each([
    [Permission.CREATE_JOB, 'Re-run'],
    [Permission.DELETE_JOB, 'Delete'],
  ])('shows an item only with its permission (%s)', async (permission, item) => {
    grant([permission]);
    render(JobActions, { ...props(), onRerun: vi.fn() });

    expect(await openMenu()).toEqual([item]);
    expect(document.querySelector('[role="separator"]')).toBeNull();
  });

  it('offers to cancel only with UPDATE_JOB', async () => {
    grant([Permission.UPDATE_JOB]);
    render(JobActions, { ...props(), onCancel: vi.fn() });

    expect(await openMenu()).toEqual(['Cancel the job']);
  });

  it('keeps the place of the menu for a reader, who has no item: View does not move', () => {
    grant([]);
    const { container } = render(JobActions, { ...props(), onRerun: vi.fn() });

    expect(screen.getAllByRole('button')).toEqual([screen.getByRole('button', { name: 'View job 057-778e' })]);
    const last = container.querySelector('[data-slot="row-actions"]')?.lastElementChild;
    expect(last).toHaveAttribute('aria-hidden', 'true');
  });

  it('turns Re-run off while a re-run is pending, so a second click starts nothing', async () => {
    render(JobActions, { ...props(), onRerun: vi.fn(), isRerunning: true });
    await openMenu();

    expect(await findFloating('menuitem', 'Re-run')).toHaveAttribute('data-disabled');
  });

  it('turns Cancel off while a cancel is pending, so a second click sends nothing', async () => {
    render(JobActions, { ...props(), onCancel: vi.fn(), isCancelling: true });
    await openMenu();

    expect(await findFloating('menuitem', 'Cancel the job')).toHaveAttribute('data-disabled');
  });
});
