import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { tick } from 'svelte';
import userEvent from '@testing-library/user-event';
import { msg } from '@lingui/core/macro';
import { SvelteMap } from 'svelte/reactivity';
import type { AccessPolicy, RoutePermission, ShellContributions } from '@scylla/core-sdk';
import { installTestNavigator } from '@test/navigator.ts';
import { findFloating, findTooltip, queryTooltip, getByHint } from '@test/render.ts';
import { testPermission } from '../../routing/__test__/test-permission.fixture.ts';
import type { NavEntry } from '../../routing/compilation/nav-entries.ts';
import type { ShellConfig } from '../shell-config.ts';
import { SIDEBAR_FADE } from '@scylla/ui/primitives';
import Badge from '../__test__/Badge.fixture.svelte';
import Bar from '../__test__/Bar.fixture.svelte';
import Stub from '../__test__/Stub.fixture.svelte';
import AppSidebarFixture from './AppSidebar.fixture.svelte';
import AppSidebarSheetFixture from './AppSidebarSheet.fixture.svelte';
import RailMenu from './RailMenu.fixture.svelte';
import SecondSidebar from './SecondSidebar.svelte';

const LIST_SECRETS = testPermission('LIST_SECRETS');

const entry = (overrides: Partial<NavEntry> = {}): NavEntry => ({
  section: 'workspace',
  title: msg`Secrets`,
  mount: 'workspace',
  url: 'secrets',
  pattern: [':workspaceSlug', 'secrets'],
  permission: LIST_SECRETS,
  ...overrides,
});

const MACHINES = { id: 'machines', title: msg`Machines` };

const groupEntries: NavEntry[] = [
  entry({
    title: msg`Runners`,
    url: 'runners',
    pattern: [':workspaceSlug', 'runners'],
    permission: undefined,
    group: MACHINES,
  }),
  entry({
    title: msg`Apps`,
    url: 'apps',
    pattern: [':workspaceSlug', 'apps'],
    permission: undefined,
    group: MACHINES,
  }),
];

const policy = (held: readonly RoutePermission[], ready = true): AccessPolicy => ({
  can: permission => held.includes(permission),
  ready: () => ready,
  guard: Stub as AccessPolicy['guard'],
});

const configWith = (overrides: Partial<ShellConfig> = {}): ShellConfig => ({
  entries: [entry()],
  sections: [
    { id: 'workspace', title: msg`Workspace` },
    { id: 'system', title: msg`System` },
  ],
  access: policy([LIST_SECRETS]),
  contributions: [{ linkParams: () => ({ workspaceSlug: 'acme-corp' }) }],
  ...overrides,
});

const railOf = () => {
  const rail = document.querySelector<HTMLElement>('[data-slot="sidebar-rail-panel"]');
  if (!rail) throw new Error('no rail');
  return rail;
};

const freeRoomOf = () => {
  const space = railOf().querySelector<HTMLElement>('[data-slot="sidebar-rail-space"]');
  if (!space) throw new Error('no free room in the rail');
  return space;
};

/** The box around a search field. */
const boxOf = (field: HTMLElement) =>
  field.closest('[data-slot="search-field"]')?.parentElement ?? null;

const secondSidebar = () => {
  const aside = document.querySelector<HTMLElement>('[data-slot="sidebar"]:is([role="navigation"], [role="complementary"])');
  if (!aside) throw new Error('no second sidebar');
  return aside;
};

let navigator: ReturnType<typeof installTestNavigator>;

beforeEach(() => {
  navigator = installTestNavigator({ pathname: '/acme-corp/dashboard' });
});

afterEach(() => {
  navigator.restore();
  vi.useRealTimers();
});

describe('the rail', () => {
  it('shows the entries that the access policy lets the user open', () => {
    render(AppSidebarFixture, { config: configWith() });

    expect(within(railOf()).getByRole('button', { name: /Secrets/ })).toBeInTheDocument();
  });

  it('hides an entry that the access policy denies', () => {
    render(AppSidebarFixture, { config: configWith({ access: policy([]) }) });

    expect(screen.queryByRole('button', { name: /Secrets/ })).not.toBeInTheDocument();
  });

  it('shows placeholders and no entry until the policy is ready', () => {
    const { container } = render(AppSidebarFixture, {
      config: configWith({
        entries: [entry({ permission: undefined })],
        access: policy([], false),
      }),
    });

    expect(screen.queryByRole('button', { name: /Secrets/ })).not.toBeInTheDocument();
    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
  });

  it('hides a link whose mount parameters nothing can fill', () => {
    render(AppSidebarFixture, { config: configWith({ contributions: [] }) });

    expect(screen.queryByRole('button', { name: /Secrets/ })).not.toBeInTheDocument();
  });

  it('shows one item for a group, and opens its first page', async () => {
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    const rail = within(railOf());
    expect(rail.queryByRole('button', { name: /Runners/ })).not.toBeInTheDocument();

    await userEvent.click(rail.getByRole('button', { name: /Machines/ }));

    expect(navigator.navigate).toHaveBeenCalledWith('/acme-corp/runners', undefined);
  });

  it('tells the extensions which page the user opened, by its path in the mount', async () => {
    const onNavOpen = vi.fn();
    const contributions: ShellContributions[] = [
      { linkParams: () => ({ workspaceSlug: 'acme-corp' }), onNavOpen },
    ];
    render(AppSidebarFixture, { config: configWith({ contributions }) });

    await userEvent.click(within(railOf()).getByRole('button', { name: /Secrets/ }));

    expect(onNavOpen).toHaveBeenCalledWith('secrets');
  });

  it('keeps a link to the page and to the group, for what points at them', () => {
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    const machines = within(railOf()).getByRole('button', { name: /Machines/ });
    expect(machines).toHaveAttribute('data-nav-url', 'runners');
    expect(machines).toHaveAttribute('data-nav-group', 'machines');
  });

  it('stays closed while the pointer moves on it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(AppSidebarFixture, { config: configWith() });
    const rail = railOf();

    await fireEvent.pointerMove(rail);
    await vi.advanceTimersByTimeAsync(1000);

    expect(rail).toHaveAttribute('data-state', 'collapsed');
  });

  it('opens and closes on a click on the free room below its rows, whose cursor shows the direction', async () => {
    render(AppSidebarFixture, { config: configWith() });
    const rail = railOf();
    expect(freeRoomOf()).toHaveClass('cursor-e-resize');

    await fireEvent.click(freeRoomOf());
    expect(rail).toHaveAttribute('data-state', 'expanded');
    expect(freeRoomOf()).toHaveClass('cursor-w-resize');

    await fireEvent.click(freeRoomOf());
    expect(rail).toHaveAttribute('data-state', 'collapsed');
  });

  it('does not open on a click between or beside its rows, where the cursor does not change', async () => {
    const members = entry({
      title: msg`Members`,
      url: 'members',
      pattern: [':workspaceSlug', 'members'],
    });
    render(AppSidebarFixture, { config: configWith({ entries: [entry(), members] }) });
    const rail = railOf();
    const rows = within(rail).getByRole('button', { name: /Secrets/ }).parentElement;
    // The part of the column below the brand cell: the rows, the free room and the footers.
    const below = rows?.parentElement;
    if (!rows || !below) throw new Error('no column of rows');
    const resizeCursors = () =>
      [rail, ...rail.querySelectorAll('*')].filter(element =>
        element.matches('.cursor-e-resize, .cursor-w-resize'),
      );

    for (const neutral of [rows, below, rail]) await fireEvent.click(neutral);
    expect(rail).toHaveAttribute('data-state', 'collapsed');
    expect(resizeCursors()).toEqual([
      freeRoomOf(),
      within(rail).getByRole('button', { name: 'Toggle Sidebar' }),
    ]);
  });

  it('closes on a click anywhere but its free room and its separator, also on the logo, the brand cell or between its rows', async () => {
    const contributions: ShellContributions[] = [
      {
        linkParams: () => ({ workspaceSlug: 'acme-corp' }),
        brand: Bar,
        sidebarFooter: [Stub],
      },
    ];
    render(AppSidebarFixture, { config: configWith({ contributions }) });
    const rail = railOf();
    const rows = within(rail).getByRole('button', { name: /Secrets/ }).parentElement;
    const below = rows?.parentElement;
    const cell = rail.querySelector<HTMLElement>('[data-slot="sidebar-brand"]');
    if (!rows || !below || !cell) throw new Error('no column of rows or no brand cell');
    const logo = within(cell).getByText('bar');
    const footer = within(rail).getByText('stub');

    for (const elsewhere of [logo, cell, rows, below, rail, footer, document.body]) {
      await fireEvent.click(freeRoomOf());
      expect(rail).toHaveAttribute('data-state', 'expanded');

      await fireEvent.click(elsewhere);
      expect(rail).toHaveAttribute('data-state', 'collapsed');
    }
  });

  it('stays closed on a click on the empty part of the brand cell, which is not a part of the bar', async () => {
    const contributions: ShellContributions[] = [
      { linkParams: () => ({ workspaceSlug: 'acme-corp' }), brand: Bar },
    ];
    render(AppSidebarFixture, { config: configWith({ contributions }) });
    const rail = railOf();
    const cell = rail.querySelector<HTMLElement>('[data-slot="sidebar-brand"]');
    if (!cell) throw new Error('no brand cell');

    await fireEvent.click(cell);

    expect(rail).toHaveAttribute('data-state', 'collapsed');
    expect(cell).not.toHaveClass('cursor-e-resize');
  });

  it('opens and closes on a click on its separator, whose cursor shows the direction', async () => {
    render(AppSidebarFixture, { config: configWith() });
    const rail = railOf();
    const separator = within(rail).getByRole('button', { name: 'Toggle Sidebar' });
    expect(separator).toHaveClass('cursor-e-resize');
    expect(separator).toHaveAttribute('aria-expanded', 'false');

    await fireEvent.click(separator);
    expect(rail).toHaveAttribute('data-state', 'expanded');
    expect(separator).toHaveClass('cursor-w-resize');
    expect(separator).toHaveAttribute('aria-expanded', 'true');

    await fireEvent.click(separator);
    expect(rail).toHaveAttribute('data-state', 'collapsed');
  });

  it('names a row in a tooltip while the closed rail shows only the icons', async () => {
    render(AppSidebarFixture, { config: configWith() });

    await userEvent.hover(within(railOf()).getByRole('button', { name: /Secrets/ }));

    expect(await findTooltip()).toHaveTextContent('Secrets');
  });

  it('gives a row no tooltip while the open rail shows its title', async () => {
    render(AppSidebarFixture, { config: configWith() });
    const rail = railOf();
    await fireEvent.click(freeRoomOf());

    await userEvent.hover(within(rail).getByRole('button', { name: /Secrets/ }));

    expect(queryTooltip()).toBeNull();
  });

  it('shows no tooltip, when the rail closes, for a row that the pointer crossed on the open rail', async () => {
    const members = entry({
      title: msg`Members`,
      url: 'members',
      pattern: [':workspaceSlug', 'members'],
    });
    render(AppSidebarFixture, { config: configWith({ entries: [entry(), members] }) });
    const rail = railOf();
    await fireEvent.click(freeRoomOf());

    await userEvent.hover(within(rail).getByRole('button', { name: /Secrets/ }));
    await userEvent.click(within(rail).getByRole('button', { name: /Members/ }));

    expect(rail).toHaveAttribute('data-state', 'collapsed');
    expect(queryTooltip()).toBeNull();
  });

  it('names a row on a focus from the keyboard', async () => {
    render(AppSidebarFixture, { config: configWith() });

    await userEvent.tab();

    expect(within(railOf()).getByRole('button', { name: /Secrets/ })).toHaveFocus();
    expect(await findTooltip()).toHaveTextContent('Secrets');
  });

  it('does not name a row again when the window gives back the focus that a click gave', async () => {
    render(AppSidebarFixture, { config: configWith() });
    const secrets = within(railOf()).getByRole('button', { name: /Secrets/ });
    await userEvent.click(secrets);
    await userEvent.unhover(secrets);
    // bits-ui keeps a closed tooltip in the document until its exit animation ends.
    await waitFor(() => expect(queryTooltip()).toBeNull());

    await fireEvent.blur(secrets);
    await fireEvent.focus(secrets);

    expect(secrets).toHaveFocus();
    expect(queryTooltip()).toBeNull();
  });

  it('opens the page of a row without opening the rail, and closes an open rail', async () => {
    render(AppSidebarFixture, { config: configWith() });
    const rail = railOf();
    const secrets = within(rail).getByRole('button', { name: /Secrets/ });

    await fireEvent.click(secrets);
    expect(rail).toHaveAttribute('data-state', 'collapsed');
    expect(navigator.navigate).toHaveBeenCalledWith('/acme-corp/secrets', undefined);

    await fireEvent.click(freeRoomOf());
    await fireEvent.click(secrets);
    expect(rail).toHaveAttribute('data-state', 'collapsed');
  });

  it('closes on a press outside and on Escape', async () => {
    render(AppSidebarFixture, { config: configWith() });
    const rail = railOf();

    await fireEvent.click(freeRoomOf());
    await fireEvent.pointerDown(document.body);
    expect(rail).toHaveAttribute('data-state', 'collapsed');

    await fireEvent.click(freeRoomOf());
    await fireEvent.keyDown(window, { key: 'Escape' });
    expect(rail).toHaveAttribute('data-state', 'collapsed');
  });

  it('stays open while one of its menus is open', async () => {
    const contributions: ShellContributions[] = [
      { linkParams: () => ({ workspaceSlug: 'acme-corp' }), sidebarFooter: [Stub] },
    ];
    render(AppSidebarFixture, { config: configWith({ contributions }) });
    const rail = railOf();
    within(rail).getByText('stub').setAttribute('data-state', 'open');

    await fireEvent.click(freeRoomOf());
    await fireEvent.pointerDown(document.body);
    await fireEvent.click(document.body);
    await fireEvent.keyDown(window, { key: 'Escape' });

    expect(rail).toHaveAttribute('data-state', 'expanded');
  });

  it('stays open on the click that opens one of its menus, and closes on a choice in it', async () => {
    const contributions: ShellContributions[] = [
      { linkParams: () => ({ workspaceSlug: 'acme-corp' }), sidebarFooter: [RailMenu] },
    ];
    render(AppSidebarFixture, { config: configWith({ contributions }) });
    const rail = railOf();
    const user = userEvent.setup();
    await user.click(freeRoomOf());

    await user.click(within(rail).getByRole('button', { name: 'Menu' }));
    expect(rail).toHaveAttribute('data-state', 'expanded');

    await user.click(await findFloating('menuitem', 'Choice'));
    expect(rail).toHaveAttribute('data-state', 'collapsed');
  });

  it('shows the footer of an extension at the end', () => {
    const contributions: ShellContributions[] = [
      { linkParams: () => ({ workspaceSlug: 'acme-corp' }), sidebarFooter: [Stub] },
    ];
    render(AppSidebarFixture, { config: configWith({ contributions }) });

    expect(within(railOf()).getByText('stub')).toBeInTheDocument();
  });

  it('puts a section with railItem at the end, as one item with all its pages', () => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: '/acme-corp/instance/users' });
    render(AppSidebarFixture, {
      config: configWith({
        sections: [{ id: 'system', title: msg`System`, railItem: { icon: undefined as never } }],
        entries: [
          entry({
            section: 'system',
            title: msg`Users`,
            url: 'instance/users',
            pattern: [':workspaceSlug', 'instance', 'users'],
            permission: undefined,
          }),
        ],
      }),
    });

    expect(within(railOf()).getByRole('button', { name: /System/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(secondSidebar()).getByRole('heading', { name: 'System' })).toBeInTheDocument();
    expect(within(secondSidebar()).getByRole('button', { name: /Users/ })).toBeInTheDocument();
  });
});

describe('the second sidebar', () => {
  beforeEach(() => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: '/acme-corp/apps/1' });
  });

  it('shows the pages of the section of the URL, under its name', () => {
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    const aside = within(secondSidebar());
    expect(aside.getByRole('heading', { name: 'Machines' })).toBeInTheDocument();
    expect(aside.getByRole('button', { name: /Runners/ })).toBeInTheDocument();
    expect(aside.getByRole('button', { name: /Apps/ })).toHaveAttribute('aria-current', 'page');
  });

  it('is a navigation landmark with the name of its section', () => {
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    expect(screen.getByRole('navigation', { name: 'Machines' })).toBe(secondSidebar());
  });

  it('shows the heading of a page above its link', () => {
    const entries = groupEntries.map((item, index) =>
      index === 1 ? { ...item, heading: msg`Quick filters` } : item,
    );
    render(AppSidebarFixture, { config: configWith({ entries }) });

    expect(within(secondSidebar()).getByText('Quick filters')).toBeInTheDocument();
  });

  it('marks the section as the current one in the rail', () => {
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    expect(within(railOf()).getByRole('button', { name: /Machines/ })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('opens a page', async () => {
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    await userEvent.click(within(secondSidebar()).getByRole('button', { name: /Runners/ }));

    expect(navigator.navigate).toHaveBeenCalledWith('/acme-corp/runners', undefined);
  });

  it('gives a row its "+", beside its button, which opens the URL of its action', async () => {
    const [runners, apps] = groupEntries;
    const entries = [
      { ...runners, action: { label: msg`Add a runner`, path: '/new' } },
      { ...apps, action: { label: msg`Add an app`, path: '?add', permission: LIST_SECRETS } },
    ];
    render(AppSidebarFixture, { config: configWith({ entries, access: policy([]) }) });

    const aside = within(secondSidebar());
    const add = aside.getByRole('button', { name: 'Add a runner' });
    expect(aside.getByRole('button', { name: 'Runners' })).not.toContainElement(add);
    expect(aside.getByRole('button', { name: 'Runners' })).toHaveClass('pr-8');
    expect(aside.queryByRole('button', { name: 'Add an app' })).not.toBeInTheDocument();
    expect(aside.getByRole('button', { name: 'Apps' })).not.toHaveClass('pr-8');

    await userEvent.click(add);

    expect(navigator.navigate).toHaveBeenCalledExactlyOnceWith('/acme-corp/runners/new', undefined);
  });

  it('renders the badge of an extension on each page', () => {
    const contributions: ShellContributions[] = [
      { linkParams: () => ({ workspaceSlug: 'acme-corp' }), navBadge: Badge },
    ];
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries, contributions }) });

    expect(screen.getByText('badge:runners')).toBeInTheDocument();
    expect(screen.getByText('badge:apps')).toBeInTheDocument();
  });

  it('collapses the column, and keeps the rail, when no section matches the URL', () => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: '/acme-corp/other' });
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    expect(document.querySelector('[data-slot="sidebar"]:is([role="navigation"], [role="complementary"])')).toBeNull();
    expect(railOf()).toBeInTheDocument();
    expect(
      document.querySelector<HTMLElement>('[data-slot="sidebar-container"]')?.style.width,
    ).toBe('56px');
  });

  it('sits on its own surface, between the rail and the page', () => {
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    expect(railOf()).toHaveClass('bg-rail');
    expect(secondSidebar()).toHaveClass('bg-second-sidebar');
  });

  it('puts its title on the line of the top bar, and its first link at the height of the first rail row', () => {
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    const title = within(secondSidebar()).getByRole('heading', { name: 'Machines' });
    expect(title.parentElement).toHaveClass('h-17', 'shrink-0', 'items-center', 'px-4');
    expect(title.parentElement).not.toHaveClass('h-12');
    const list = within(secondSidebar()).getByRole('button', { name: /Runners/ }).closest('ul');
    expect(list).toHaveClass('pt-2');
  });

  it('keeps the title cell and the place of the rows while the access loads', () => {
    render(AppSidebarFixture, {
      config: configWith({ entries: groupEntries, access: policy([], false) }),
    });

    const title = secondSidebar().querySelector('[data-slot="skeleton"].w-24')?.parentElement;
    expect(title).toHaveClass('h-17', 'shrink-0', 'items-center', 'px-4');
    const rows = title?.nextElementSibling;
    expect(rows).toHaveClass('pt-2');
    expect(rows?.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
  });

  describe('with no title (the column of a space, the sheet of a phone)', () => {
    const content = {
      id: 'machines',
      title: 'Machines',
      pages: [{ title: 'Runners', href: '/acme-corp/runners', url: 'runners' }],
    };
    const props = { content, pathname: '/acme-corp/runners', badges: [], onOpenPage: () => {} };
    const search = { label: 'Search machines', placeholder: 'Search', value: '', onchange: () => {} };

    it('has no title cell, and the links start after the same space as before', () => {
      const { container } = render(SecondSidebar, { ...props, ready: true, untitled: true });

      expect(container.querySelector('h2')).toBeNull();
      expect(container.querySelector('.h-17')).toBeNull();
      expect(screen.getByRole('button', { name: 'Runners' }).closest('ul')).toHaveClass('pt-2');
    });

    it('keeps the place of the search field and of the placeholders of the rows', () => {
      const { unmount } = render(SecondSidebar, { ...props, ready: true, untitled: true, search });
      expect(boxOf(screen.getByRole('searchbox'))).toHaveClass('px-2', 'pt-2', 'pb-2');
      expect(screen.getByRole('button', { name: 'Runners' }).closest('ul')).not.toHaveClass('pt-2');
      unmount();

      const { container } = render(SecondSidebar, { ...props, ready: false, untitled: true });
      const rows = container.querySelector('[data-slot="skeleton"]')?.closest('.gap-0\\.5');
      expect(rows).toHaveClass('flex', 'flex-col', 'gap-0.5', 'px-2', 'pt-2');
      expect(container.querySelector('.h-17')).toBeNull();
    });
  });

  it('puts the search field of a module below the title, and the links right after it', () => {
    const contributions: ShellContributions[] = [
      {
        linkParams: () => ({ workspaceSlug: 'acme-corp' }),
        secondSidebarSearch: shown => () =>
          shown() === 'machines'
            ? { label: 'Search machines', placeholder: 'Search', value: '', onchange: () => {} }
            : undefined,
      },
    ];
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries, contributions }) });

    const field = within(secondSidebar()).getByRole('searchbox', { name: 'Search machines' });
    expect(boxOf(field)).toHaveClass('px-2', 'pt-2', 'pb-2');
    const list = within(secondSidebar()).getByRole('button', { name: /Runners/ }).closest('ul');
    expect(list).not.toHaveClass('pt-2');
  });

  describe('the links of a module', () => {
    const machineLinks =
      (shown: () => string | undefined) => (): { title: string; href: string }[] =>
        shown() === 'machines'
          ? [
              { title: 'runner-1', href: '/acme-corp/runners/1' },
              { title: 'runner-2', href: '/acme-corp/runners/2' },
            ]
          : [];

    const withMachineLinks = (): ShellContributions[] => [
      { linkParams: () => ({ workspaceSlug: 'acme-corp' }), secondSidebarLinks: machineLinks },
    ];

    it('shows them after the pages, apart from them', () => {
      render(AppSidebarFixture, {
        config: configWith({ entries: groupEntries, contributions: withMachineLinks() }),
      });

      const names = within(secondSidebar())
        .getAllByRole('button')
        .map(button => button.textContent?.trim());
      expect(names).toEqual(['Runners', 'Apps', 'runner-1', 'runner-2']);
      const first = within(secondSidebar()).getByRole('button', { name: 'runner-1' });
      expect(first.closest('li')).toHaveClass('border-t');
      expect(
        within(secondSidebar()).getByRole('button', { name: 'runner-2' }).closest('li'),
      ).not.toHaveClass('border-t');
    });

    it('shows the icon of the entity of a link in place of its icon', () => {
      const contributions: ShellContributions[] = [
        {
          linkParams: () => ({ workspaceSlug: 'acme-corp' }),
          secondSidebarLinks: shown => () =>
            shown() === 'machines'
              ? [
                  {
                    title: 'runner-1',
                    href: '/acme-corp/runners/1',
                    entityIcon: { image: '/images/1' },
                  },
                ]
              : [],
        },
      ];
      render(AppSidebarFixture, { config: configWith({ entries: groupEntries, contributions }) });

      const link = within(secondSidebar()).getByRole('button', { name: 'runner-1' });
      const tile = link.querySelector('[data-slot="entity-icon"]');
      expect(tile).toHaveClass('size-5');
      expect(tile?.querySelector('img')).toHaveAttribute('src', '/images/1');
    });

    it('shows the sections of the links, folds one and shows its number of links', async () => {
      const folded = new SvelteMap<string, boolean>([['g-1', false]]);
      const section = (key: string, title: string) => ({
        key,
        title,
        color: 'chart-2',
        folded: folded.get(key) ?? false,
        onToggle: (next: boolean) => folded.set(key, next),
      });
      const contributions: ShellContributions[] = [
        {
          linkParams: () => ({ workspaceSlug: 'acme-corp' }),
          secondSidebarLinks: shown => () =>
            shown() === 'machines'
              ? [
                  { title: 'runner-1', href: '/acme-corp/runners/1', section: section('g-1', 'Build') },
                  { title: 'runner-2', href: '/acme-corp/runners/2', section: section('g-1', 'Build') },
                  {
                    title: 'runner-3',
                    href: '/acme-corp/runners/3',
                    section: section('g-2', 'Deploy'),
                    status: { tone: 'running' as const, label: 'A job runs' },
                  },
                ]
              : [],
        },
      ];
      render(AppSidebarFixture, { config: configWith({ entries: groupEntries, contributions }) });

      const build = within(secondSidebar()).getByRole('button', { name: 'Build' });
      expect(build).toHaveAttribute('aria-expanded', 'true');
      expect(build.closest('li')).toHaveClass('border-t');
      expect(build.querySelector('[data-slot="color-glyph"] svg')).toHaveAttribute(
        'stroke',
        'var(--chart-2)',
      );
      expect(within(secondSidebar()).getByRole('img', { name: 'A job runs' })).toBeInTheDocument();

      await userEvent.click(build);

      expect(folded.get('g-1')).toBe(true);
      const closed = within(secondSidebar()).getByRole('button', { name: 'Build 2' });
      expect(closed).toHaveAttribute('aria-expanded', 'false');
      expect(within(secondSidebar()).getByRole('button', { name: /runner-3/ })).toBeInTheDocument();
    });

    it('gives a section its "+", which opens the URL of its action, and no "+" to the others', async () => {
      const section = (key: string, title: string, href?: string) => ({
        key,
        title,
        folded: false,
        onToggle: () => {},
        ...(href && { action: { label: `New machine in ${title}`, href } }),
      });
      const contributions: ShellContributions[] = [
        {
          linkParams: () => ({ workspaceSlug: 'acme-corp' }),
          secondSidebarLinks: shown => () =>
            shown() === 'machines'
              ? [
                  {
                    title: 'runner-1',
                    href: '/acme-corp/runners/1',
                    section: section('g-1', 'Build', '/acme-corp/runners/new?group=g-1'),
                  },
                  { title: 'runner-2', href: '/acme-corp/runners/2', section: section('g-2', 'Deploy') },
                ]
              : [],
        },
      ];
      render(AppSidebarFixture, { config: configWith({ entries: groupEntries, contributions }) });

      const add = within(secondSidebar()).getByRole('button', { name: 'New machine in Build' });
      // Out of the button that folds the section: a click on the "+" does not fold it.
      expect(add.closest('[aria-expanded]')).toBeNull();
      expect(
        within(secondSidebar()).queryByRole('button', { name: 'New machine in Deploy' }),
      ).not.toBeInTheDocument();

      await userEvent.click(add);

      expect(navigator.navigate).toHaveBeenCalledWith('/acme-corp/runners/new?group=g-1', undefined);
      expect(within(secondSidebar()).getByRole('button', { name: 'Build' })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
    });

    it('opens the URL of a link', async () => {
      render(AppSidebarFixture, {
        config: configWith({ entries: groupEntries, contributions: withMachineLinks() }),
      });

      await userEvent.click(within(secondSidebar()).getByRole('button', { name: 'runner-2' }));

      expect(navigator.navigate).toHaveBeenCalledWith('/acme-corp/runners/2', undefined);
    });

    it('filters them with the search field of the module', async () => {
      const typed = new SvelteMap<'query', string>([['query', '']]);
      const query = () => typed.get('query') ?? '';
      const contributions: ShellContributions[] = [
        {
          linkParams: () => ({ workspaceSlug: 'acme-corp' }),
          secondSidebarLinks: shown => () =>
            shown() === 'machines'
              ? [
                  { title: 'runner-1', href: '/acme-corp/runners/1' },
                  { title: 'builder', href: '/acme-corp/runners/2' },
                ].filter(link => link.title.includes(query()))
              : [],
          secondSidebarSearch: shown => () =>
            shown() === 'machines'
              ? {
                  label: 'Search machines',
                  placeholder: 'Search machines',
                  value: query(),
                  onchange: value => typed.set('query', value),
                }
              : undefined,
        },
      ];
      render(AppSidebarFixture, { config: configWith({ entries: groupEntries, contributions }) });

      await userEvent.type(
        within(secondSidebar()).getByRole('searchbox', { name: 'Search machines' }),
        'run',
      );

      expect(within(secondSidebar()).queryByRole('button', { name: 'builder' })).toBeNull();
      expect(within(secondSidebar()).getByRole('button', { name: 'runner-1' })).toBeInTheDocument();

      await userEvent.click(within(secondSidebar()).getByRole('button', { name: 'Clear search' }));

      expect(query()).toBe('');
      expect(within(secondSidebar()).getByRole('button', { name: 'builder' })).toBeInTheDocument();
    });

    it('says so when the search of the module matches no link', async () => {
      const typed = new SvelteMap<'query', string>([['query', '']]);
      const query = () => typed.get('query') ?? '';
      const contributions: ShellContributions[] = [
        {
          linkParams: () => ({ workspaceSlug: 'acme-corp' }),
          secondSidebarSearch: shown => () =>
            shown() === 'machines'
              ? {
                  label: 'Search machines',
                  placeholder: 'Search machines',
                  value: query(),
                  onchange: value => typed.set('query', value),
                  empty: query() ? 'No machine matches.' : undefined,
                }
              : undefined,
        },
      ];
      render(AppSidebarFixture, { config: configWith({ entries: groupEntries, contributions }) });
      expect(within(secondSidebar()).queryByText('No machine matches.')).toBeNull();

      await userEvent.type(
        within(secondSidebar()).getByRole('searchbox', { name: 'Search machines' }),
        'zzz',
      );

      expect(within(secondSidebar()).getByText('No machine matches.')).toBeInTheDocument();
    });

    it('shows none for another item', () => {
      navigator.restore();
      navigator = installTestNavigator({ pathname: '/acme-corp/secrets' });
      render(AppSidebarFixture, {
        config: configWith({
          entries: [entry(), ...groupEntries],
          contributions: withMachineLinks(),
        }),
      });

      expect(within(secondSidebar()).queryByRole('button', { name: /runner/ })).toBeNull();
    });

    it('draws the status of a link as the shape of the jobs, a failure as a cross', () => {
      const contributions: ShellContributions[] = [
        {
          linkParams: () => ({ workspaceSlug: 'acme-corp' }),
          secondSidebarLinks: shown => () =>
            shown() === 'machines'
              ? [
                  {
                    title: 'runner-1',
                    href: '/acme-corp/runners/1',
                    status: { tone: 'failed' as const, label: 'The last job failed' },
                  },
                  {
                    title: 'runner-2',
                    href: '/acme-corp/runners/2',
                    status: { tone: 'running' as const, label: 'A job runs' },
                  },
                ]
              : [],
        },
      ];
      render(AppSidebarFixture, { config: configWith({ entries: groupEntries, contributions }) });

      const failed = within(secondSidebar()).getByRole('img', { name: 'The last job failed' });
      expect(failed).toHaveAttribute('data-slot', 'status-shape');
      expect(failed).toHaveAttribute('data-state', 'failed');
      expect(within(secondSidebar()).getByRole('img', { name: 'A job runs' })).toHaveAttribute(
        'data-state',
        'running',
      );
    });

    it('keeps the marks of the hidden links in the title of a folded section, a failure first', () => {
      const section = {
        key: 'g-1',
        title: 'Build',
        folded: true,
        onToggle: () => undefined,
      };
      const contributions: ShellContributions[] = [
        {
          linkParams: () => ({ workspaceSlug: 'acme-corp' }),
          secondSidebarLinks: shown => () =>
            shown() === 'machines'
              ? [
                  {
                    title: 'runner-1',
                    href: '/acme-corp/runners/1',
                    section,
                    status: { tone: 'running' as const, label: 'A job runs' },
                  },
                  {
                    title: 'runner-2',
                    href: '/acme-corp/runners/2',
                    section,
                    status: { tone: 'failed' as const, label: 'The last job failed' },
                  },
                  { title: 'runner-3', href: '/acme-corp/runners/3', section },
                ]
              : [],
        },
      ];
      render(AppSidebarFixture, { config: configWith({ entries: groupEntries, contributions }) });

      const title = within(secondSidebar()).getByRole('button', { name: /^Build/ });
      expect(title).toHaveAttribute('aria-expanded', 'false');
      expect(within(secondSidebar()).queryByRole('button', { name: 'runner-1' })).toBeNull();
      const marks = within(title).getAllByRole('img');
      expect(marks.map(mark => mark.getAttribute('data-state'))).toEqual(['failed', 'running']);
      expect(marks[0]).toHaveAccessibleName('runner-2: The last job failed');
      expect(marks[1]).toHaveAccessibleName('runner-1: A job runs');
      expect(title).toHaveTextContent('3');
    });

    describe('in the sheet of a phone', () => {
      const matchMedia = window.matchMedia;

      beforeEach(() => {
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
          matches: true,
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }));
      });

      afterEach(() => {
        window.matchMedia = matchMedia;
      });

      const openSheet = async (pathname: string) => {
        navigator.restore();
        navigator = installTestNavigator({ pathname });
        render(AppSidebarSheetFixture, {
          config: configWith({
            entries: [entry(), ...groupEntries],
            contributions: withMachineLinks(),
          }),
        });
        await userEvent.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));
      };

      it('shows them, as the second sidebar does, in a card after the section of the URL', async () => {
        await openSheet('/acme-corp/runners');

        const runner = await screen.findByRole('button', { name: 'runner-1' });
        const card = runner.closest<HTMLElement>('[data-part="sheet-module-links"]');
        expect(card).not.toBeNull();
        expect(within(card!).getByText('Machines')).toBeInTheDocument();
        expect(within(card!).getByRole('button', { name: 'runner-2' })).toBeInTheDocument();
        expect(runner.closest('li')).not.toHaveClass('border-t');
      });

      it('keeps the shape of the list in the sheet, and plays no fade when the sheet shows it', async () => {
        // A phone, with motion: only the query of the reduced motion answers no.
        window.matchMedia = vi.fn().mockImplementation((query: string) => ({
          matches: query !== '(prefers-reduced-motion: reduce)',
          media: query,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        }));
        await openSheet('/acme-corp/runners');

        const runner = await screen.findByRole('button', { name: 'runner-1' });
        const list = runner.closest('ul[class*="overflow-y-auto"]');
        const aside = list?.parentElement?.parentElement;
        expect(aside?.matches('[data-slot="sidebar"]:is([role="navigation"], [role="complementary"])')).toBe(true);
        // The list keeps the place of its rows, with 4 px of room on each side for their rings.
        expect(aside).toHaveClass('[&>div>ul]:-mx-1', '[&>div>ul]:px-1');
        expect(vi.mocked(Element.prototype.animate).mock.contexts).not.toContain(list?.parentElement);
      });

      it('opens a link and closes the sheet', async () => {
        await openSheet('/acme-corp/runners');

        await userEvent.click(await screen.findByRole('button', { name: 'runner-2' }));

        expect(navigator.navigate).toHaveBeenCalledWith('/acme-corp/runners/2', undefined);
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      });

      it('shows none on the pages of another item', async () => {
        await openSheet('/acme-corp/secrets');

        expect(await screen.findByRole('button', { name: 'Secrets' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /runner/ })).toBeNull();
      });
    });
  });
});

describe('the fade of the frame after its skeletons', () => {
  const SYSTEM_USERS = entry({
    section: 'system',
    title: msg`Users`,
    url: 'instance/users',
    pattern: [':workspaceSlug', 'instance', 'users'],
    permission: undefined,
  });
  const sections = [
    { id: 'workspace', title: msg`Workspace` },
    { id: 'system', title: msg`System`, railItem: { icon: undefined as never } },
  ];

  /** A policy that is not ready until the test calls `becomeReady`. */
  const loadingAccess = (ready = false) => {
    const state = new SvelteMap([['ready', ready]]);
    const access: AccessPolicy = {
      can: () => true,
      ready: () => state.get('ready') ?? false,
      guard: Stub as AccessPolicy['guard'],
    };
    return { access, becomeReady: () => state.set('ready', true) };
  };

  const open = (
    access: AccessPolicy,
    contributions: ShellContributions[] = [{ linkParams: () => ({ workspaceSlug: 'acme-corp' }) }],
  ) =>
    render(AppSidebarFixture, {
      config: configWith({ entries: [...groupEntries, SYSTEM_USERS], sections, access, contributions }),
    });

  const animated = () => vi.mocked(Element.prototype.animate).mock.contexts;
  /** The wrapper of the content of the second sidebar: it holds each of its states. */
  const content = () => secondSidebar().firstElementChild;
  const rows = () => railOf().querySelector('.overflow-y-auto');
  const endItems = () =>
    within(railOf()).getByRole('button', { name: /System/ }).closest('.mt-2');
  const withPanel: ShellContributions[] = [
    {
      linkParams: () => ({ workspaceSlug: 'acme-corp' }),
      secondSidebarPanels: { machines: Bar },
    },
  ];

  beforeEach(() => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: '/acme-corp/runners' });
  });

  it('fades the content of the second sidebar in after its skeleton', async () => {
    const { access, becomeReady } = loadingAccess();
    open(access);
    expect(secondSidebar().querySelector('[data-slot="skeleton"]')).not.toBeNull();

    becomeReady();
    await tick();

    expect(within(secondSidebar()).getByRole('heading', { name: 'Machines' })).toBeInTheDocument();
    expect(animated()).toContain(content());
  });

  it('fades a panel in after the skeleton of the second sidebar', async () => {
    const { access, becomeReady } = loadingAccess();
    open(access, withPanel);

    becomeReady();
    await tick();

    expect(within(secondSidebar()).getByText('bar')).toBeInTheDocument();
    expect(animated()).toContain(content());
  });

  it('fades the rows of the rail and its end items in after their skeleton', async () => {
    const { access, becomeReady } = loadingAccess();
    open(access);
    expect(railOf().querySelector('[data-slot="skeleton"]')).not.toBeNull();

    becomeReady();
    await tick();

    expect(within(railOf()).getByRole('button', { name: /Machines/ })).toBeInTheDocument();
    expect(animated()).toContain(rows());
    expect(animated()).toContain(endItems());
  });

  it('plays no fade at the first paint when the access is ready at once', async () => {
    open(loadingAccess(true).access);
    await tick();

    expect(within(secondSidebar()).getByRole('heading', { name: 'Machines' })).toBeInTheDocument();
    expect(animated()).not.toContain(content());
    expect(animated()).not.toContain(rows());
    expect(animated()).not.toContain(endItems());
  });

  it('plays no fade after the skeletons with reduced motion', async () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const { access, becomeReady } = loadingAccess();
    open(access);

    becomeReady();
    await tick();

    expect(within(secondSidebar()).getByRole('heading', { name: 'Machines' })).toBeInTheDocument();
    expect(animated()).not.toContain(content());
    expect(animated()).not.toContain(rows());
    expect(animated()).not.toContain(endItems());
  });

  describe('on a change of section', () => {
    const page = new SvelteMap([['pathname', '/acme-corp/runners']]);
    const goTo = async (pathname: string) => {
      page.set('pathname', pathname);
      await tick();
    };

    beforeEach(() => {
      page.set('pathname', '/acme-corp/runners');
      navigator.restore();
      navigator = installTestNavigator({ pathname: () => page.get('pathname') ?? '/' });
    });

    it('fades the content in from a list of links to another list', async () => {
      open(loadingAccess(true).access);
      const before = content();

      await goTo('/acme-corp/instance/users');

      expect(within(secondSidebar()).getByRole('heading', { name: 'System' })).toBeInTheDocument();
      expect(content()).not.toBe(before);
      expect(animated()).toContain(content());
    });

    it('fades the content in from a panel to a list of links', async () => {
      open(loadingAccess(true).access, withPanel);
      expect(within(secondSidebar()).getByText('bar')).toBeInTheDocument();

      await goTo('/acme-corp/instance/users');

      expect(within(secondSidebar()).getByRole('heading', { name: 'System' })).toBeInTheDocument();
      expect(animated()).toContain(content());
    });

    it('fades the content in from a list of links to a panel', async () => {
      page.set('pathname', '/acme-corp/instance/users');
      open(loadingAccess(true).access, withPanel);
      expect(within(secondSidebar()).getByRole('heading', { name: 'System' })).toBeInTheDocument();

      await goTo('/acme-corp/runners');

      expect(within(secondSidebar()).getByText('bar')).toBeInTheDocument();
      expect(animated()).toContain(content());
    });
  });
});

describe('the brand cell of the rail', () => {
  const withBrand = (): ShellContributions[] => [
    { linkParams: () => ({ workspaceSlug: 'acme-corp' }), brand: Bar },
  ];
  const cells = () => [...document.querySelectorAll<HTMLElement>('[data-slot="sidebar-brand"]')];
  const cellOf = () => {
    const [cell] = cells();
    if (!cell) throw new Error('no brand cell');
    return cell;
  };
  const container = () => {
    const element = document.querySelector<HTMLElement>('[data-slot="sidebar-container"]');
    if (!element) throw new Error('no sidebar container');
    return element;
  };

  it('is the first cell of the rail, on the line of the top bar, before the rows', () => {
    render(AppSidebarFixture, { config: configWith({ contributions: withBrand() }) });

    const cell = cellOf();
    expect(cells()).toHaveLength(1);
    expect(railOf()).toContainElement(cell);
    expect(cell).toHaveClass('h-17', 'shrink-0');
    expect(within(cell).getByText('bar')).toBeInTheDocument();
    expect(cell.parentElement?.firstElementChild).toBe(cell);
    const secrets = within(railOf()).getByRole('button', { name: /Secrets/ });
    expect(cell.compareDocumentPosition(secrets) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('keeps its height with no brand and while the access loads, above the placeholders of the rows', () => {
    const { container: root } = render(AppSidebarFixture, {
      config: configWith({ contributions: [], access: policy([], false) }),
    });

    const cell = cellOf();
    expect(cell).toHaveClass('h-17');
    expect(cell).toBeEmptyDOMElement();
    const placeholder = root.querySelector('[data-slot="skeleton"]');
    expect(placeholder).not.toBeNull();
    expect(cell.compareDocumentPosition(placeholder!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('lets the rail, the second sidebar and the handle start at the top of the window', () => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: '/acme-corp/apps/1' });
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    const handle = screen.getByRole('separator', { name: 'Resize sidebar' });
    for (const part of [railOf(), secondSidebar(), handle]) {
      expect(part).toHaveClass('top-0');
      expect(part).not.toHaveClass('top-17');
    }
    // No band above the two columns.
    expect(container().querySelector(':scope > [data-slot="sidebar-brand"]')).toBeNull();
  });

  it('has no color and no line of its own: the rail is its surface', () => {
    render(AppSidebarFixture, { config: configWith({ contributions: withBrand() }) });

    expect(cellOf().className).not.toMatch(/(^|\s)(bg-|border)/);
    expect(railOf()).toHaveClass('bg-rail');
  });

  it('fades the label of a row with the open state of the rail, as the brand does', () => {
    render(AppSidebarFixture, { config: configWith() });

    const label = within(railOf()).getByText('Secrets');
    expect(label).toHaveClass(...SIDEBAR_FADE.split(' '));
  });

  it('opens the labels in order: the brand, the rows from the top, then the end rows and the footers', () => {
    render(AppSidebarFixture, {
      config: configWith({
        entries: [
          entry(),
          entry({
            title: msg`Pipelines`,
            url: 'pipelines',
            pattern: [':workspaceSlug', 'pipelines'],
            permission: undefined,
          }),
          ...groupEntries,
          entry({
            section: 'system',
            title: msg`Users`,
            url: 'instance/users',
            pattern: [':workspaceSlug', 'instance', 'users'],
            permission: undefined,
          }),
        ],
        sections: [
          { id: 'workspace', title: msg`Workspace` },
          { id: 'system', title: msg`System`, railItem: { icon: undefined as never } },
        ],
        contributions: [{ ...withBrand()[0], sidebarFooter: [Stub] }],
      }),
    });

    const step = (element: Element | null) =>
      (element as HTMLElement | null)?.style.getPropertyValue('--rail-step');
    const labels = [...railOf().querySelectorAll('[data-nav-url]')].map(row => [
      row.lastElementChild?.textContent,
      step(row.lastElementChild),
    ]);
    expect(labels).toEqual([
      ['Secrets', '1'],
      ['Pipelines', '2'],
      ['Machines', '3'],
      ['System', '1'],
    ]);
    expect(step(railOf().querySelector('[data-slot="sidebar-rail-footers"]'))).toBe('2');
    // The brand is step 0: no variable on its cell or above it.
    expect(cellOf().closest('[style*="--rail-step"]')).toBeNull();
    expect(cellOf().querySelector('[style*="--rail-step"]')).toBeNull();
  });

  it('keeps the width of a label of the open rail while the rail moves: the edge cuts it, not an ellipsis', () => {
    render(AppSidebarFixture, {
      config: configWith({
        entries: [
          entry({ icon: Stub as never }),
          entry({
            section: 'system',
            title: msg`Users`,
            url: 'instance/users',
            pattern: [':workspaceSlug', 'instance', 'users'],
            permission: undefined,
          }),
        ],
        sections: [
          { id: 'workspace', title: msg`Workspace` },
          { id: 'system', title: msg`System`, railItem: { icon: undefined as never } },
        ],
        contributions: [{ ...withBrand()[0], sidebarFooter: [Stub] }],
      }),
    });

    const withIcon = within(railOf()).getByText('Secrets');
    const noIcon = within(railOf()).getByText('System');
    for (const label of [withIcon, noIcon]) {
      // No shrink with the row: a title longer than the open row still gets the ellipsis.
      expect(label).toHaveClass('shrink-0', 'truncate', 'pointer-events-none');
      // The width of the open row comes from the list of the label, which does not move.
      expect(label.closest('[data-nav-url]')?.parentElement).toHaveClass('@container/rail');
    }
    // The open row less its padding (2 x 8 px), and the icon (16 px) and the gap (8 px).
    expect(withIcon).toHaveClass('max-w-[calc(100cqw_-_2.5rem)]');
    expect(noIcon).toHaveClass('max-w-[calc(100cqw_-_1rem)]');
    // A footer gets the same container, for its own labels.
    expect(railOf().querySelector('[data-slot="sidebar-rail-footers"]')).toHaveClass(
      '@container/rail',
    );
  });

  it('continues the light line of the right edge of the rail on the second sidebar', () => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: '/acme-corp/apps/1' });
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    expect(secondSidebar()).toHaveClass('border-r', 'border-sidebar-border');
    expect(secondSidebar()).not.toHaveClass('border-input');
    expect(railOf()).toHaveClass('border-r', 'border-sidebar-border');
  });

  it('keeps the light line on the open rail, which covers the second sidebar', async () => {
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    await fireEvent.click(freeRoomOf());

    expect(railOf()).toHaveAttribute('data-state', 'expanded');
    expect(railOf()).toHaveClass('border-r', 'border-sidebar-border');
    expect(railOf()).not.toHaveClass('border-input');
  });
});

describe('the handle of the second sidebar', () => {
  const STORAGE_KEY = 'scylla.shell.second-sidebar-width';
  const viewport = window.innerWidth;
  const handle = () => screen.getByRole('separator', { name: 'Resize sidebar' });
  const slot = () => {
    const container = document.querySelector<HTMLElement>('[data-slot="sidebar-container"]');
    if (!container) throw new Error('no sidebar container');
    return container;
  };

  const renderOnPage = (pathname = '/acme-corp/apps/1') => {
    navigator.restore();
    navigator = installTestNavigator({ pathname });
    return render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });
  };

  const drag = async (from: number, to: number) => {
    await fireEvent.pointerDown(handle(), { button: 0, isPrimary: true, clientX: from });
    await fireEvent.pointerMove(handle(), { clientX: to });
    await fireEvent.pointerUp(handle(), { clientX: to });
  };

  beforeEach(() => {
    window.innerWidth = 1920;
    localStorage.clear();
  });

  afterEach(() => {
    window.innerWidth = viewport;
    localStorage.clear();
  });

  it('is a vertical separator that tells the width and its limits', () => {
    renderOnPage();

    expect(handle()).toHaveAttribute('aria-orientation', 'vertical');
    expect(handle()).toHaveAttribute('aria-valuenow', '200');
    expect(handle()).toHaveAttribute('aria-valuemin', '140');
    expect(handle()).toHaveAttribute('aria-valuemax', '400');
    expect(handle()).toHaveAttribute('aria-controls', secondSidebar().id);
    expect(handle()).toHaveAttribute('tabindex', '0');
    expect(handle()).toHaveClass('cursor-ew-resize');
  });

  it('gives the page the room that the rail and the second sidebar leave', () => {
    renderOnPage();

    expect(slot().style.width).toBe('256px');
  });

  it('moves with a drag, stores the width at the end, and keeps the cursor during the drag', async () => {
    renderOnPage();

    await fireEvent.pointerDown(handle(), { button: 0, isPrimary: true, clientX: 256 });
    expect(handle()).toHaveAttribute('data-active', 'pointer');
    expect(document.documentElement).toHaveClass('cursor-ew-resize');

    await fireEvent.pointerMove(handle(), { clientX: 316 });
    expect(slot().style.width).toBe('316px');
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();

    await fireEvent.pointerUp(handle(), { clientX: 316 });
    expect(handle()).not.toHaveAttribute('data-active');
    expect(document.documentElement).not.toHaveClass('cursor-ew-resize');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('260');
  });

  it('does not go past the limits with a drag', async () => {
    renderOnPage();

    await drag(256, 40);
    expect(handle()).toHaveAttribute('aria-valuenow', '140');

    await drag(256, 1200);
    expect(handle()).toHaveAttribute('aria-valuenow', '400');
  });

  it('ignores a press with another button', async () => {
    renderOnPage();

    await fireEvent.pointerDown(handle(), { button: 2, isPrimary: true, clientX: 256 });
    await fireEvent.pointerMove(handle(), { clientX: 316 });

    expect(handle()).toHaveAttribute('aria-valuenow', '200');
  });

  it('moves with the keyboard, and each key stores the width', async () => {
    renderOnPage();
    handle().focus();

    await userEvent.keyboard('{ArrowRight}');
    expect(handle()).toHaveAttribute('aria-valuenow', '216');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('216');

    await userEvent.keyboard('{ArrowLeft}');
    expect(handle()).toHaveAttribute('aria-valuenow', '200');

    await userEvent.keyboard('{ArrowLeft}');
    expect(handle()).toHaveAttribute('aria-valuenow', '184');

    await userEvent.keyboard('{End}');
    expect(handle()).toHaveAttribute('aria-valuenow', '400');

    await userEvent.keyboard('{ArrowRight}');
    expect(handle()).toHaveAttribute('aria-valuenow', '400');

    await userEvent.keyboard('{Home}');
    expect(handle()).toHaveAttribute('aria-valuenow', '140');

    await userEvent.keyboard('{ArrowLeft}');
    expect(handle()).toHaveAttribute('aria-valuenow', '140');
  });

  it.each([
    ['a double click', () => fireEvent.dblClick(handle())],
    [
      'Enter',
      async () => {
        handle().focus();
        await userEvent.keyboard('{Enter}');
      },
    ],
  ])('goes back to the default width with %s, and stores it', async (_name, reset) => {
    localStorage.setItem(STORAGE_KEY, '320');
    renderOnPage();

    await reset();

    expect(handle()).toHaveAttribute('aria-valuenow', '200');
    expect(slot().style.width).toBe('256px');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('200');
  });

  it('gives the full text of a link in its title, because a narrow second sidebar cuts it', () => {
    renderOnPage();

    expect(getByHint('Runners', secondSidebar())).toHaveClass('truncate');
  });

  it('keeps the width after a page load', async () => {
    const { unmount } = renderOnPage();
    await drag(256, 356);
    unmount();

    renderOnPage();

    expect(handle()).toHaveAttribute('aria-valuenow', '300');
    expect(slot().style.width).toBe('356px');
  });

  it('gives the room of the page back when the window gets narrow', async () => {
    localStorage.setItem(STORAGE_KEY, '400');
    renderOnPage();
    expect(slot().style.width).toBe('456px');

    window.innerWidth = 1024;
    await fireEvent(window, new Event('resize'));
    expect(handle()).toHaveAttribute('aria-valuemax', '264');
    expect(slot().style.width).toBe('320px');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('400');

    window.innerWidth = 1920;
    await fireEvent(window, new Event('resize'));
    expect(slot().style.width).toBe('456px');
  });

  it('is not on a page with no second sidebar', () => {
    renderOnPage('/acme-corp/other');

    expect(screen.queryByRole('separator', { name: 'Resize sidebar' })).not.toBeInTheDocument();
  });

  it('is not there until the access policy is ready', () => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: '/acme-corp/apps/1' });
    render(AppSidebarFixture, {
      config: configWith({ entries: groupEntries, access: policy([], false) }),
    });

    expect(screen.queryByRole('separator', { name: 'Resize sidebar' })).not.toBeInTheDocument();
  });

  it('gives its width to the open rail, which covers all the second sidebar', async () => {
    renderOnPage();
    await drag(256, 356);

    await fireEvent.click(freeRoomOf());
    expect(railOf().style.width).toBe('356px');
  });

  it('is not over the edge of the open rail, whose separator closes the rail over its full height', async () => {
    renderOnPage();
    const separator = within(railOf()).getByRole('button', { name: 'Toggle Sidebar' });
    await fireEvent.click(separator);

    expect(railOf()).toHaveAttribute('data-state', 'expanded');
    expect(screen.queryByRole('separator', { name: 'Resize sidebar' })).not.toBeInTheDocument();

    await fireEvent.click(separator);

    expect(railOf()).toHaveAttribute('data-state', 'collapsed');
    expect(handle()).toBeInTheDocument();
  });
});

describe('a section with noRailItem', () => {
  const accountConfig = () =>
    configWith({
      sections: [
        { id: 'workspace', title: msg`Workspace` },
        { id: 'account', title: msg`Account`, noRailItem: true },
      ],
      entries: [
        entry({ permission: undefined }),
        entry({
          section: 'account',
          title: msg`Profile`,
          url: 'account/profile',
          pattern: [':workspaceSlug', 'account', 'profile'],
          permission: undefined,
        }),
        entry({
          section: 'account',
          title: msg`Danger zone`,
          url: 'account/danger-zone',
          pattern: [':workspaceSlug', 'account', 'danger-zone'],
          permission: undefined,
          danger: true,
        }),
      ],
    });

  const openAt = (pathname: string) => {
    navigator.restore();
    navigator = installTestNavigator({ pathname });
    render(AppSidebarFixture, { config: accountConfig() });
  };

  it('fills the second sidebar on its pages, and selects no row of the rail', () => {
    openAt('/acme-corp/account/profile');

    const aside = within(secondSidebar());
    expect(aside.getByRole('heading', { name: 'Account' })).toBeInTheDocument();
    expect(aside.getByRole('button', { name: 'Profile' })).toHaveAttribute('aria-current', 'page');
    expect(within(railOf()).queryByRole('button', { name: /Account/ })).not.toBeInTheDocument();
    expect(
      within(railOf())
        .getAllByRole('button')
        .filter(button => button.getAttribute('aria-current') === 'page'),
    ).toHaveLength(0);
  });

  it('opens a page of the section from the second sidebar', async () => {
    openAt('/acme-corp/account/profile');

    await userEvent.click(within(secondSidebar()).getByRole('button', { name: 'Danger zone' }));

    expect(navigator.navigate).toHaveBeenCalledWith('/acme-corp/account/danger-zone', undefined);
  });

  it('shows a danger link apart and in red, also while it is the current one', () => {
    openAt('/acme-corp/account/danger-zone');

    const danger = within(secondSidebar()).getByRole('button', { name: 'Danger zone' });
    expect(danger).toHaveClass('text-destructive');
    expect(danger).toHaveAttribute('aria-current', 'page');
    expect(danger.closest('li')).toHaveClass('border-t');
    expect(within(secondSidebar()).getByRole('button', { name: 'Profile' })).not.toHaveClass(
      'text-destructive',
    );
  });

  describe('in the sheet of a phone', () => {
    const matchMedia = window.matchMedia;

    beforeEach(() => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: true,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));
    });

    afterEach(() => {
      window.matchMedia = matchMedia;
    });

    const openSheet = async (pathname: string) => {
      navigator.restore();
      navigator = installTestNavigator({ pathname });
      render(AppSidebarSheetFixture, { config: accountConfig() });
      await userEvent.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));
    };

    it('has no handle to resize, and keeps the sheet of the design', async () => {
      localStorage.setItem('scylla.shell.second-sidebar-width', '400');
      await openSheet('/acme-corp/secrets');

      expect(await screen.findByRole('button', { name: 'Secrets' })).toBeInTheDocument();
      expect(screen.queryByRole('separator', { name: 'Resize sidebar' })).not.toBeInTheDocument();
      expect(document.querySelector('[data-mobile="true"]')).toHaveStyle('--sidebar-width: 18rem');
      localStorage.clear();
    });

    it('shows its links on its pages, with a danger link in red while it is current', async () => {
      await openSheet('/acme-corp/account/danger-zone');

      const danger = await screen.findByRole('button', { name: 'Danger zone' });
      expect(screen.getByRole('button', { name: 'Profile' })).toBeInTheDocument();
      expect(danger).toHaveAttribute('data-active', 'true');
      expect(danger).toHaveClass('data-[active=true]:text-destructive');
      expect(danger).not.toHaveClass('data-[active=true]:text-sidebar-accent-foreground');
    });

    it('gives a row its "+", which opens its URL and closes the sheet', async () => {
      navigator.restore();
      navigator = installTestNavigator({ pathname: '/acme-corp/dashboard' });
      const entries = [entry({ action: { label: msg`New secret`, path: '?add' } })];
      render(AppSidebarSheetFixture, { config: configWith({ entries }) });
      await userEvent.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));

      await userEvent.click(await screen.findByRole('button', { name: 'New secret' }));

      expect(navigator.navigate).toHaveBeenCalledExactlyOnceWith(
        '/acme-corp/secrets?add',
        undefined,
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    it('adds no entry to the history for the "+" of the open page: "Back" leaves it at once', async () => {
      navigator.restore();
      navigator = installTestNavigator({ pathname: '/acme-corp/secrets' });
      const entries = [entry({ action: { label: msg`New secret`, path: '?add' } })];
      render(AppSidebarSheetFixture, { config: configWith({ entries }) });
      await userEvent.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));

      await userEvent.click(await screen.findByRole('button', { name: 'New secret' }));

      expect(navigator.navigate).toHaveBeenCalledExactlyOnceWith('/acme-corp/secrets?add=', {
        replace: true,
      });
    });

    it('hides its links on the other pages', async () => {
      await openSheet('/acme-corp/secrets');

      expect(await screen.findByRole('button', { name: 'Secrets' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Profile' })).not.toBeInTheDocument();
    });

    it('closes after a click on a link, also when the page stays mounted', async () => {
      await openSheet('/acme-corp/account/profile');

      await userEvent.click(await screen.findByRole('button', { name: 'Danger zone' }));

      expect(navigator.navigate).toHaveBeenCalledWith('/acme-corp/account/danger-zone', undefined);
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
  });

  it('leaves the second sidebar to the other sections on their pages', () => {
    openAt('/acme-corp/secrets');

    expect(within(secondSidebar()).getByRole('heading', { name: 'Secrets' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Profile' })).not.toBeInTheDocument();
  });
});

describe('the row back to the list in the second sidebar of a project', () => {
  const project = '/acme-corp/projects/p1';
  const projectEntries: NavEntry[] = [
    entry({
      section: 'projects',
      title: msg`All projects`,
      url: 'projects',
      pattern: [':workspaceSlug', 'projects'],
      permission: undefined,
    }),
    entry({
      section: 'project',
      title: msg`Pipelines`,
      url: '',
      pattern: [':workspaceSlug', 'projects', ':projectId'],
      permission: undefined,
    }),
    entry({
      section: 'project',
      title: msg`Secrets`,
      url: 'secrets',
      pattern: [':workspaceSlug', 'projects', ':projectId', 'secrets'],
      permission: undefined,
    }),
  ];
  const projectConfig = (contributions: ShellContributions[] = []) =>
    configWith({
      entries: projectEntries,
      sections: [
        { id: 'projects', title: msg`Projects`, railItem: { icon: Stub as never } },
        {
          id: 'project',
          title: msg`Project`,
          within: { railItem: 'projects', titleParam: 'projectName' },
        },
      ],
      contributions: [
        {
          linkParams: () => ({ workspaceSlug: 'acme-corp' }),
          breadcrumbParams: () => ({ projectName: 'Prelude' }),
        },
        ...contributions,
      ],
    });
  const backRow = () => document.querySelector<HTMLElement>('[data-part="second-sidebar-back"]');

  beforeEach(() => {
    navigator.restore();
    navigator = installTestNavigator({
      pathname: `${project}/secrets`,
      params: { workspaceSlug: 'acme-corp', projectId: 'p1' },
    });
  });

  it('is the first row of the list, 6 px apart from the pages, and never the current page', () => {
    render(AppSidebarFixture, { config: projectConfig() });
    const aside = within(secondSidebar());

    expect(aside.getByRole('heading', { name: 'Prelude' })).toBeInTheDocument();
    const back = backRow();
    expect(back).not.toBeNull();
    expect(back?.parentElement?.firstElementChild).toBe(back);
    expect(back).toHaveClass('mb-1.5');
    const button = within(back as HTMLElement).getByRole('button', { name: 'All projects' });
    expect(button).not.toHaveAttribute('aria-current');
    expect(button).toHaveClass('h-8', 'hover:bg-accent', 'focus-visible:ring-sidebar-ring');
    expect(aside.getByRole('button', { name: 'Secrets' })).toHaveAttribute('aria-current', 'page');
  });

  describe('in the sheet of a phone', () => {
    const matchMedia = window.matchMedia;

    beforeEach(() => {
      window.matchMedia = vi.fn().mockImplementation((query: string) => ({
        matches: true,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }));
    });

    afterEach(() => {
      window.matchMedia = matchMedia;
    });

    const openSheet = async (contributions: ShellContributions[] = []) => {
      render(AppSidebarSheetFixture, { config: projectConfig(contributions) });
      await userEvent.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));
      await screen.findByRole('button', { name: 'All projects' });
    };
    const selected = () =>
      [...document.querySelectorAll('[aria-current="page"], [data-active="true"]')].map(link =>
        link.textContent?.trim(),
      );

    it('selects one link: the longest match of the URL', async () => {
      await openSheet();

      expect(selected()).toEqual(['Secrets']);
      expect(screen.getByRole('button', { name: 'Secrets' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    });

    it('selects the link of a module in place of the page above it', async () => {
      navigator.restore();
      navigator = installTestNavigator({
        pathname: '/acme-corp/projects/p9/jobs',
        params: { workspaceSlug: 'acme-corp' },
      });
      await openSheet([
        {
          secondSidebarLinks: id => () =>
            id() === 'projects'
              ? [{ title: 'Billing', href: '/acme-corp/projects/p9', icon: Stub as never }]
              : [],
        },
      ]);

      await waitFor(() => expect(selected()).toEqual([expect.stringContaining('Billing')]));
    });
  });

  it('opens the list', async () => {
    render(AppSidebarFixture, { config: projectConfig() });

    await userEvent.click(within(backRow() as HTMLElement).getByRole('button'));

    expect(navigator.navigate).toHaveBeenCalledWith('/acme-corp/projects', undefined);
  });

  it('has no badge and no data-nav-url: a badge and a tour find the row of the list itself', () => {
    render(AppSidebarFixture, { config: projectConfig([{ navBadge: Badge }]) });

    const button = within(backRow() as HTMLElement).getByRole('button', { name: 'All projects' });
    expect(button).not.toHaveAttribute('data-nav-url');
    expect(within(button).queryByText(/^badge:/)).toBeNull();
    expect(within(secondSidebar()).getByText('badge:secrets')).toBeInTheDocument();
    expect(secondSidebar().querySelector('[data-nav-url="projects"]')).toBeNull();
  });

  it('is not on a page with no section within the rail item', () => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: '/acme-corp/apps/1' });
    render(AppSidebarFixture, { config: configWith({ entries: groupEntries }) });

    expect(backRow()).toBeNull();
  });

  it('is not in the sheet of a phone, where the list of the module links shows', async () => {
    const matchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    const links: ShellContributions = {
      secondSidebarLinks: shown => () =>
        shown() === 'project' ? [{ title: 'nightly', href: `${project}/pipelines/n1` }] : [],
    };
    render(AppSidebarSheetFixture, { config: projectConfig([links]) });

    await userEvent.click(screen.getByRole('button', { name: 'Toggle Sidebar' }));

    expect(await screen.findByRole('button', { name: 'nightly' })).toBeInTheDocument();
    expect(backRow()).toBeNull();
    window.matchMedia = matchMedia;
  });
});
