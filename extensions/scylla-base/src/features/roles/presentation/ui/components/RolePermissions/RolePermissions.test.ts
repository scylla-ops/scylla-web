import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findTooltip, render } from '@test/render.ts';
import type { RoleEntity } from '@base/features/roles/domain/entities/role.entity.ts';
import type { CatalogArea } from '@base/features/roles/domain/structs/catalog.struct.ts';
import RolePermissions from './RolePermissions.svelte';

const area = (id: string, actions: string[]): CatalogArea => ({
  id,
  level: 'project',
  machine: false,
  permissions: actions.map(action => ({
    id: `${id}.${action}`,
    action,
    dependsOn: [],
    implicit: false,
  })),
});

const areas = [
  area('pipelines', ['view', 'edit', 'run']),
  area('triggers', ['manage']),
  area('jobs', ['view', 'edit']),
  area('job_logs', ['view']),
];

const role = (over: Partial<RoleEntity> = {}): RoleEntity => ({
  key: 'r-1',
  name: 'Release manager',
  description: '',
  level: 'project',
  holder: 'people',
  grantName: 'r-1',
  builtin: false,
  fullControl: false,
  permissions: ['pipelines.edit', 'pipelines.run', 'triggers.manage', 'jobs.edit', 'job_logs.view'],
  holderCount: 0,
  ...over,
});

const rect = (width: number) =>
  ({ width, height: 0, x: 0, y: 0, top: 0, left: 0, right: width, bottom: 0 }) as DOMRect;

/** The width of the cell. */
let cell: number;

/** The cell is 250 px wide, a chip 100 px and the "+N" pill 30 px: two chips fit beside the pill. */
beforeEach(() => {
  cell = 250;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.querySelector(':scope > [data-measure]')) return rect(cell);
    if (this.parentElement?.hasAttribute('data-measure')) {
      return rect(this.textContent?.trim().startsWith('+') ? 30 : 100);
    }
    return rect(0);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('RolePermissions', () => {
  it('keeps the chips on one line and counts the others in "+N"', () => {
    render(RolePermissions, { role: role(), areas });

    const more = screen.getByRole('button', { name: '+2' });
    const line = within(more.parentElement as HTMLElement);
    expect(line.getByText('Pipelines')).toBeInTheDocument();
    expect(line.getByText('Edit · Run')).toBeInTheDocument();
    expect(line.getByText('Triggers')).toBeInTheDocument();
    expect(line.queryByText('Jobs')).toBeNull();
    expect(line.queryByText('Job logs')).toBeNull();
  });

  it('gives "+N" the room of its focus ring in each box that clips it, also when it is alone', () => {
    cell = 60;
    render(RolePermissions, { role: role(), areas });

    const more = screen.getByRole('button', { name: '+4' });
    expect(more.previousElementSibling).toBeNull();
    const clips: Element[] = [];
    for (let box = more.parentElement; box; box = box.parentElement) {
      if (box.classList.contains('overflow-hidden')) clips.push(box);
    }
    expect(clips).toHaveLength(2);
    for (const box of clips) expect(box).toHaveClass('-m-1', 'p-1');
    // The height of the row, which a chip gave.
    expect(more.parentElement).toHaveClass('min-h-8', 'items-center');
  });

  it('lists the hidden resources and their actions in the card of "+N"', async () => {
    render(RolePermissions, { role: role(), areas });

    await userEvent.hover(screen.getByRole('button', { name: '+2' }));

    const card = within(await findTooltip());
    expect(card.getByText('2 more permissions')).toBeInTheDocument();
    const [jobs, logs] = card.getAllByRole('listitem', { hidden: true });
    expect(within(jobs).getByText('Jobs')).toBeInTheDocument();
    expect(within(jobs).getByText('Edit')).toBeInTheDocument();
    expect(within(logs).getByText('Job logs')).toBeInTheDocument();
    expect(within(logs).getByText('View')).toBeInTheDocument();
    expect(card.getByText('Open the role to change them.')).toBeInTheDocument();
  });

  it('widens the card to its longest row up to the viewport, and wraps the actions that do not fit under the resource', async () => {
    render(RolePermissions, { role: role(), areas });

    await userEvent.hover(screen.getByRole('button', { name: '+2' }));

    const card = await findTooltip();
    expect(card).toHaveClass(
      'w-max',
      'max-w-[min(320px,var(--bits-tooltip-content-available-width))]',
    );
    const [jobs] = within(card).getAllByRole('listitem', { hidden: true });
    const edit = within(jobs).getByText('Edit');
    expect(jobs).toHaveClass('flex-wrap');
    expect(edit.parentElement).toHaveClass('flex-wrap');
    expect(edit).toHaveClass('whitespace-nowrap');
  });

  it('limits the card to its room in the window: the list is cut, not the title or the last line', async () => {
    render(RolePermissions, { role: role(), areas });

    await userEvent.hover(screen.getByRole('button', { name: '+2' }));

    const card = await findTooltip();
    expect(card).toHaveClass('flex-col', 'max-h-(--bits-tooltip-content-available-height)');
    expect(within(card).getByText('2 more permissions')).toHaveClass('shrink-0');
    expect(within(card).getByText('Open the role to change them.')).toHaveClass('shrink-0');
    expect(within(card).getByRole('list', { hidden: true })).toHaveClass(
      'min-h-0',
      'overflow-hidden',
    );
  });

  it('ends the list of the card with a fade only when the list is cut', async () => {
    let room = 200;
    vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(400);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockImplementation(() => room);
    const { unmount } = render(RolePermissions, { role: role(), areas });

    await userEvent.hover(screen.getByRole('button', { name: '+2' }));
    const cut = within(await findTooltip()).getByRole('list', { hidden: true });
    expect(cut).toHaveAttribute('data-cut');
    expect(cut).toHaveClass(
      'data-cut:[mask-image:linear-gradient(to_bottom,black_calc(100%-1.5rem),transparent)]',
    );
    unmount();

    room = 400;
    render(RolePermissions, { role: role(), areas });
    await userEvent.hover(screen.getByRole('button', { name: '+2' }));
    const whole = within(await findTooltip()).getByRole('list', { hidden: true });
    expect(whole).not.toHaveAttribute('data-cut');
  });

  it('opens the card from the keyboard too', async () => {
    render(RolePermissions, { role: role({ builtin: true }), areas });

    screen.getByRole('button', { name: '+2' }).focus();

    await waitFor(async () =>
      expect(await findTooltip()).toHaveTextContent('Open the role to see them all.'),
    );
  });

  it('gives the focus ring of "+N" 4 px of room in the two boxes that clip it, also with no chip', () => {
    cell = 100;
    render(RolePermissions, { role: role(), areas });

    const more = screen.getByRole('button', { name: '+4' });
    expect(more.previousElementSibling).toBeNull();
    const line = more.parentElement;
    expect(line).toHaveClass('overflow-hidden', '-m-1', 'p-1', 'min-h-8');
    expect(line?.parentElement).toHaveClass('overflow-hidden', '-m-1', 'p-1');
    expect(more).not.toHaveClass('outline-none');
  });

  it('clips the hidden copy of all the chips, so that it does not widen the scroll of the table', () => {
    const { container } = render(RolePermissions, { role: role(), areas });

    expect(container.querySelector('[data-measure]')?.parentElement).toHaveClass('overflow-hidden');
  });

  it('shows no "+N" when every chip fits', () => {
    render(RolePermissions, {
      role: role({ permissions: ['pipelines.edit', 'triggers.manage'] }),
      areas,
    });

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says full control for a role with every permission of its level', () => {
    render(RolePermissions, { role: role({ fullControl: true }), areas });

    expect(screen.getByText('Full control')).toBeInTheDocument();
    expect(screen.getByText('also delete the project')).toBeInTheDocument();
  });

  it('cuts the hint of full control in a narrow column, and gives it whole on hover', () => {
    render(RolePermissions, { role: role({ fullControl: true }), areas });

    const hint = screen.getByText('also delete the project');
    expect(hint).toHaveClass('truncate');
    expect(hint).toHaveAttribute('data-hint', 'also delete the project');
    expect(hint.parentElement).toHaveClass('max-w-full');
  });

  it('says view only for a role that only views', () => {
    render(RolePermissions, {
      role: role({ permissions: ['pipelines.view', 'job_logs.view'] }),
      areas,
    });

    expect(screen.getByText('View only')).toBeInTheDocument();
    expect(screen.getByText('pipelines, job logs')).toBeInTheDocument();
  });
});
