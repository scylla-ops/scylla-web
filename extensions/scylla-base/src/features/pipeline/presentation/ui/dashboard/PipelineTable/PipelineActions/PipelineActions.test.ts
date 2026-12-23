import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { expectNoLayoutShift } from '@test/layout.ts';
import { findFloating, findTooltip, openContextMenu, render } from '@test/render.ts';
import PipelineActions from './PipelineActions.svelte';

const props = () => ({
  pipelineId: 'pipeline-1',
  name: 'nightly',
  onRun: vi.fn(),
  onEdit: vi.fn(),
  onDuplicate: vi.fn(),
  onViewJobs: vi.fn(),
  onViewTriggers: vi.fn(),
});

const grant = (permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        { scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'restricted', permissions } },
      ],
    },
  });

const menuButton = () => screen.getByRole('button', { name: 'Actions for nightly' });

const openMenu = async (): Promise<(string | undefined)[]> => {
  await userEvent.click(menuButton());
  const items = await screen.findAllByRole('menuitem', { hidden: true });
  return items.map(item => item.textContent?.trim());
};

beforeEach(() => {
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
});

afterEach(() => permissionsStore.setState({ permissions: null }));

describe('PipelineActions', () => {
  it('shows Run and the menu of the pipeline, and the other actions in the menu', async () => {
    render(PipelineActions, props());

    expect(screen.getAllByRole('button')).toEqual([
      screen.getByRole('button', { name: 'Run nightly' }),
      menuButton(),
    ]);
    expect(await openMenu()).toEqual(['Edit', 'Duplicate', 'View Jobs', 'Triggers']);
  });

  it('names the item in the main action: the tooltip stays short', async () => {
    render(PipelineActions, { ...props(), name: 'deploy' });

    await userEvent.hover(screen.getByRole('button', { name: 'Run deploy' }));

    expect(await findTooltip()).toHaveTextContent(/^Run$/);
  });

  it.each([
    ['Edit', 'onEdit'],
    ['Duplicate', 'onDuplicate'],
    ['View Jobs', 'onViewJobs'],
    ['Triggers', 'onViewTriggers'],
  ] as const)('runs only its own action from the item %s', async (item, handler) => {
    const handlers = props();
    render(PipelineActions, handlers);

    await openMenu();
    await userEvent.click(await findFloating('menuitem', item));

    const called = Object.entries(handlers)
      .filter(([, value]) => typeof value === 'function' && value.mock.calls.length > 0)
      .map(([key]) => key);
    expect(called).toEqual([handler]);
  });

  it('opens a file pipeline read only: View in place of Edit', async () => {
    grant([Permission.READ_PIPELINE]);
    render(PipelineActions, { ...props(), fromFile: true });

    expect(await openMenu()).toEqual(['View', 'View Jobs']);
  });

  it.each([
    [Permission.UPDATE_PIPELINE, ['Edit']],
    [Permission.CREATE_PIPELINE, ['Duplicate']],
    [Permission.MANAGE_TRIGGERS, ['Triggers']],
  ])('shows an item only with its permission (%s)', async (permission, items) => {
    grant([permission]);
    render(PipelineActions, { ...props(), onViewJobs: undefined });

    expect(screen.queryByRole('button', { name: 'Run nightly' })).not.toBeInTheDocument();
    expect(await openMenu()).toEqual(items);
  });

  it('shows Run and no menu to a person who can only run', () => {
    grant([Permission.RUN_PIPELINE]);
    render(PipelineActions, { ...props(), onViewJobs: undefined });

    expect(screen.getAllByRole('button')).toEqual([screen.getByRole('button', { name: 'Run nightly' })]);
  });

  it('keeps Run and the menu in their place while the run starts', async () => {
    const handlers = props();
    const { rerender } = render(PipelineActions, handlers);
    const run = screen.getByRole('button', { name: 'Run nightly' });

    await expectNoLayoutShift(
      () => rerender({ ...handlers, isRunning: true }),
      [run, menuButton()],
    );

    expect(run).toHaveAttribute('aria-busy', 'true');
    expect(run).toBeDisabled();
  });

  it('turns Duplicate off in its place while the copy is made', async () => {
    render(PipelineActions, { ...props(), isDuplicating: true });

    await openMenu();

    expect(await findFloating('menuitem', 'Duplicate')).toHaveAttribute('data-disabled');
  });

  describe('the context menu of the row', () => {
    const showInRow = (overrides: Partial<ReturnType<typeof props>> & { fromFile?: boolean } = {}) => {
      const row = document.body.appendChild(document.createElement('div'));
      row.dataset.contextMenuTarget = '';
      const handlers = { ...props(), ...overrides };
      render(PipelineActions, { target: row, props: handlers });
      return { row, handlers };
    };

    it('holds the actions of the pipeline and the copy of its id', async () => {
      const { row, handlers } = showInRow();

      expect(await openContextMenu(row)).toEqual([
        'Run',
        'Edit',
        'Duplicate',
        'Copy ID',
        'View Jobs',
        'Triggers',
      ]);
      await userEvent.click(await findFloating('menuitem', 'Run'));
      expect(handlers.onRun).toHaveBeenCalledOnce();
      expect(handlers.onEdit).not.toHaveBeenCalled();
    });

    it('holds no action that writes for a reader', async () => {
      grant([]);
      const { row } = showInRow();

      expect(await openContextMenu(row)).toEqual(['Copy ID', 'View Jobs']);
    });
  });
});
