import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { flushSync, tick } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { render, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { msg } from '@lingui/core/macro';
import ServerIcon from '@lucide/svelte/icons/server';
import type { EntityIconProps } from '@scylla/ui';
import type { TrailCrumb } from '@scylla/core-sdk';
import { expectNoLayoutShift } from '@test/layout.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { findTooltip } from '@test/render.ts';
import type { NavEntry } from '../../routing/compilation/nav-entries.ts';
import type { ShownSidebarHolder } from '../AppSidebar/shown-sidebar.state.svelte.ts';
import type { ShellConfig } from '../shell-config.ts';
import Bar from '../__test__/Bar.fixture.svelte';
import type { ShownSidebar, TrailSource } from './breadcrumbs.ts';
import TopBarFixture from './TopBar.fixture.svelte';

const crumb = (label: string, pathname: string, tooltip?: string): TrailCrumb => ({
  breadcrumb: () => ({ label, ...(tooltip !== undefined && { tooltip }) }),
  pathname,
});

const inMachines = (title: string, url: string): NavEntry => ({
  section: 'machines',
  title: { id: title, message: title },
  mount: 'workspace',
  url,
  pattern: [':workspaceSlug', url],
});

const config: ShellConfig = {
  entries: [inMachines('Runners', 'runners'), inMachines('Apps', 'apps')],
  sections: [{ id: 'machines', title: msg`Machines`, railItem: { icon: ServerIcon } }],
  contributions: [{ topBarEnd: [Bar], linkParams: () => ({ workspaceSlug: 'acme' }) }],
};

/** A holder with a fixed value, as the double sidebar gives it. */
const holder = (current: ShownSidebar | undefined): ShownSidebarHolder => ({
  show: () => () => undefined,
  current,
});

const machines = { title: 'Machines', href: '/acme/runners', icon: ServerIcon };
const runnersSource: TrailSource = {
  root: machines,
  row: { title: 'Runners', href: '/acme/runners' },
};
const runners: ShownSidebar = { ready: true, source: runnersSource };

const banner = () => screen.getByRole('banner');
const nav = () => document.querySelector<HTMLElement>('[data-slot="breadcrumb"]');
const items = () => [...document.querySelectorAll('[data-slot="breadcrumb-item"]')];
const animated = () => vi.mocked(Element.prototype.animate).mock.contexts;

const withReducedMotion = () => {
  const matchMedia = window.matchMedia.bind(window);
  window.matchMedia = vi.fn((query: string) => ({
    ...matchMedia(query),
    matches: query === '(prefers-reduced-motion: reduce)',
  }));
  return () => {
    window.matchMedia = matchMedia;
  };
};

let navigator: ReturnType<typeof installTestNavigator>;

beforeEach(() => {
  navigator = installTestNavigator({
    pathname: '/acme/runners/1',
    trail: [crumb('Runners', '/acme/runners'), crumb('builder-1', '/acme/runners/1')],
  });
});

afterEach(() => {
  navigator.restore();
});

describe('the trail of the top bar', () => {
  it('shows a skeleton in place of the trail while the access is not ready on a large screen', () => {
    render(TopBarFixture, { config, shownSidebar: holder({ ready: false }) });

    expect(nav()).toBeNull();
    expect(banner().querySelector('[data-slot="skeleton"]')).toHaveClass('h-4', 'w-32');
  });

  it('starts at the icon root, a link to the first page of the rail item, named by a hidden text and a tooltip', async () => {
    render(TopBarFixture, { config, shownSidebar: holder(runners) });
    const root = within(nav() as HTMLElement).getByRole('link', { name: 'Machines' });

    expect(root).toHaveAttribute('href', '/acme/runners');
    expect(root).toHaveClass('size-6', '-mx-1', 'rounded-sm', 'text-muted-foreground');
    expect(root).not.toHaveAttribute('data-hint');
    expect(root).not.toHaveAttribute('disabled');
    expect(root.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(root.querySelector('svg')).toHaveClass('size-4');
    expect(root.querySelector('.sr-only')).toHaveTextContent('Machines');

    await userEvent.tab();
    expect(root).toHaveFocus();
    expect(await findTooltip()).toHaveTextContent('Machines');
  });

  it('gives the root, the row, then the route crumbs below the row, the last one current', () => {
    render(TopBarFixture, { config, shownSidebar: holder(runners) });

    expect(items().map(item => item.textContent?.trim())).toEqual([
      'Machines',
      'Runners',
      'builder-1',
    ]);
    expect(within(nav() as HTMLElement).getByRole('link', { name: 'Runners' })).toHaveAttribute(
      'href',
      '/acme/runners',
    );
    const current = nav()?.querySelector('[aria-current="page"]');
    expect(current).toHaveTextContent('builder-1');
    expect(current).not.toHaveAttribute('tabindex');
    expect(current?.tagName).toBe('SPAN');
  });

  it('shows the root alone as the current crumb when the row has its name, not as a link', () => {
    navigator.restore();
    navigator = installTestNavigator({
      pathname: '/acme/library',
      trail: [crumb('Library', '/acme/library')],
    });
    const library: TrailSource = {
      root: { title: 'Library', href: '/acme/library', icon: ServerIcon },
      row: { title: 'Library', href: '/acme/library' },
    };
    render(TopBarFixture, { config, shownSidebar: holder({ ready: true, source: library }) });

    expect(items()).toHaveLength(1);
    expect(nav()?.querySelector('a')).toBeNull();
    const current = nav()?.querySelector('[aria-current="page"]');
    expect(current).toHaveClass('size-6', 'text-foreground');
    expect(current).toHaveTextContent('Library');
    expect(current).not.toHaveAttribute('tabindex');
  });

  it('shows a root with no icon as a text crumb with the link classes', () => {
    const source: TrailSource = { ...runnersSource, root: { title: 'Machines', href: '/acme/runners' } };
    render(TopBarFixture, { config, shownSidebar: holder({ ready: true, source }) });
    const root = within(nav() as HTMLElement).getByRole('link', { name: 'Machines' });

    expect(root.querySelector('svg')).toBeNull();
    expect(root).toHaveClass('text-muted-foreground', 'hover:text-foreground');
  });

  it('keeps the root a link while a panel does not know its name', () => {
    const source: TrailSource = { root: machines, panel: { name: undefined } };
    render(TopBarFixture, { config, shownSidebar: holder({ ready: true, source }) });

    expect(items()).toHaveLength(1);
    expect(within(nav() as HTMLElement).getByRole('link', { name: 'Machines' })).toBeInTheDocument();
    expect(nav()?.querySelector('[aria-current="page"]')).toBeNull();
  });

  it('gives a crumb with a tooltip no title, and shows the tooltip', async () => {
    navigator.restore();
    navigator = installTestNavigator({
      pathname: '/acme/runners/1',
      trail: [crumb('#a5ff80e2', '/acme/runners/1', 'Job #full-a5ff80e2')],
    });
    render(TopBarFixture, { config, shownSidebar: holder(runners) });
    const job = nav()?.querySelector('[aria-current="page"]') as HTMLElement;

    expect(job).toHaveTextContent('#a5ff80e2');
    expect(job.querySelector('[data-hint]')).toBeNull();
    await userEvent.hover(job);
    expect(await findTooltip()).toHaveTextContent('Job #full-a5ff80e2');
  });

  it('gives a label with no tooltip its full text as a title', () => {
    render(TopBarFixture, { config, shownSidebar: holder(runners) });

    expect(nav()?.querySelector('[aria-current="page"] span')).toHaveAttribute(
      'data-hint',
      'builder-1',
    );
  });

  describe('the entity crumb', () => {
    const project = '/acme/projects/p1';
    const entitySource = (icon: () => EntityIconProps | undefined): TrailSource => ({
      root: { title: 'Projects', href: '/acme/projects', icon: ServerIcon },
      entity: { title: 'Prelude', href: project, icon },
      row: { title: 'Pipelines', href: project },
    });

    beforeEach(() => {
      navigator.restore();
      navigator = installTestNavigator({ pathname: project });
    });

    it('holds a skeleton of the size of the icon, then the icon, with no move of its name', async () => {
      const icons = new SvelteMap<'p1', EntityIconProps>();
      render(TopBarFixture, {
        config,
        shownSidebar: holder({ ready: true, source: entitySource(() => icons.get('p1')) }),
      });
      const entity = within(nav() as HTMLElement).getByRole('link', { name: 'Prelude' });
      const box = entity.querySelector('[data-slot="breadcrumb-entity-icon"]') as HTMLElement;
      expect(entity).toHaveAttribute('href', project);
      expect(entity).toHaveClass('gap-1.5');
      expect(box).toHaveClass('size-4');
      expect(box.querySelector('[data-slot="skeleton"]')).toHaveClass('size-4', 'rounded-[4px]');
      const name = entity.querySelector('span[data-hint="Prelude"]') as HTMLElement;

      await expectNoLayoutShift(
        () => {
          icons.set('p1', { color: 'primary' });
          flushSync();
        },
        name,
        { within: nav() as HTMLElement },
      );

      expect(box.querySelector('[data-slot="skeleton"]')).toBeNull();
      expect(box.querySelector('[data-slot="entity-icon"]')).not.toBeNull();
    });

    it('fades the icon in over its skeleton', async () => {
      const icons = new SvelteMap<'p1', EntityIconProps>();
      render(TopBarFixture, {
        config,
        shownSidebar: holder({ ready: true, source: entitySource(() => icons.get('p1')) }),
      });

      icons.set('p1', { color: 'primary' });
      await tick();

      const box = nav()?.querySelector('[data-slot="breadcrumb-entity-icon"]');
      expect(animated()).toContain(box?.firstElementChild);
    });
  });

  describe('on a phone', () => {
    const none = holder(undefined);

    it('gives the same trail from the nav model, with no double sidebar', () => {
      render(TopBarFixture, { config, shownSidebar: none });

      expect(banner().querySelector('[data-slot="skeleton"]')).toBeNull();
      expect(items().map(item => item.textContent?.trim())).toEqual([
        'Machines',
        'Runners',
        'builder-1',
      ]);
      expect(within(nav() as HTMLElement).getByRole('link', { name: 'Machines' })).toHaveAttribute(
        'href',
        '/acme/runners',
      );
    });

    it('shows the name of a panel after the root, as on a large screen', () => {
      const withPanel: ShellConfig = {
        ...config,
        contributions: [
          ...config.contributions,
          {
            secondSidebarPanels: { machines: Bar },
            secondSidebarPanelCrumbs: { machines: () => 'Ops overview' },
          },
        ],
      };
      render(TopBarFixture, { config: withPanel, shownSidebar: none });

      expect(items().map(item => item.textContent?.trim())).toEqual(['Machines', 'Ops overview']);
    });

    it('shows a skeleton while the access is not ready', () => {
      render(TopBarFixture, {
        config: { ...config, access: { ready: () => false, can: () => true, guard: Bar as never } },
        shownSidebar: none,
      });

      expect(nav()).toBeNull();
      expect(banner().querySelector('[data-slot="skeleton"]')).toHaveClass('h-4', 'w-32');
    });
  });

  it('keeps the place of the trail with no source, before the end of the bar, and the same node when a trail comes', async () => {
    const { rerender } = render(TopBarFixture, {
      config,
      shownSidebar: holder({ ready: true }),
    });
    const cell = banner().querySelector('.min-w-6.flex-1');
    expect(cell).not.toBeNull();
    expect(nav()).toBeNull();
    expect(cell?.nextElementSibling).toHaveTextContent('bar');

    await rerender({ config, shownSidebar: holder(runners) });

    expect(banner().querySelector('.min-w-6.flex-1')).toBe(cell);
    expect(cell).toContainElement(nav());
    expect(cell?.nextElementSibling).toHaveTextContent('bar');
  });

  it('fades the trail in when it comes after the skeleton, but not each crumb', async () => {
    const { rerender } = render(TopBarFixture, { config, shownSidebar: holder({ ready: false }) });

    await rerender({ config, shownSidebar: holder(runners) });
    await tick();

    expect(nav()).not.toBeNull();
    expect(animated()).toContain(nav());
    expect(animated().filter(element => items().includes(element as Element))).toEqual([]);
  });

  it('plays no fade at the first paint of the trail', async () => {
    render(TopBarFixture, { config, shownSidebar: holder(runners) });
    await tick();

    expect(nav()).not.toBeNull();
    expect(animated()).not.toContain(nav());
    expect(animated().filter(element => items().includes(element as Element))).toEqual([]);
  });

  it('fades in only the crumb and the separator that come on a navigation, not the ones that stay', async () => {
    // The root alone: the panel does not know its name yet.
    const { rerender } = render(TopBarFixture, {
      config,
      shownSidebar: holder({ ready: true, source: { root: machines, panel: { name: undefined } } }),
    });
    const root = items()[0];

    await rerender({ config, shownSidebar: holder(runners) });
    await tick();

    const [first, ...added] = items();
    expect(first).toBe(root);
    expect(animated()).not.toContain(root);
    for (const item of added) expect(animated()).toContain(item);
    const separators = [...document.querySelectorAll('[data-slot="breadcrumb-separator"]')];
    expect(separators[0]).toHaveClass('hidden');
    expect(animated()).not.toContain(separators[0]);
    for (const separator of separators.slice(1)) expect(animated()).toContain(separator);
  });

  it('plays no fade of a new crumb with reduced motion', async () => {
    const restore = withReducedMotion();
    const { rerender } = render(TopBarFixture, {
      config,
      shownSidebar: holder({ ready: true, source: { root: machines, panel: { name: undefined } } }),
    });

    await rerender({ config, shownSidebar: holder(runners) });
    await tick();

    expect(animated().filter(element => items().includes(element as Element))).toEqual([]);
    restore();
  });

  it('plays no fade after the skeleton with reduced motion', async () => {
    const restore = withReducedMotion();
    const { rerender } = render(TopBarFixture, { config, shownSidebar: holder({ ready: false }) });

    await rerender({ config, shownSidebar: holder(runners) });
    await tick();

    expect(nav()).not.toBeNull();
    expect(animated()).not.toContain(nav());
    restore();
  });

  it('gives a link crumb the focus ring of the design system, with no change of its box', () => {
    render(TopBarFixture, { config, shownSidebar: holder(runners) });
    const link = within(nav() as HTMLElement).getByRole('link', { name: 'Runners' });

    expect(link).toHaveClass('outline-hidden', 'focus-visible:ring-2', 'focus-visible:ring-ring');
    // A ring is a shadow: it adds no padding, margin or border that moves the crumbs.
    expect([...link.classList].filter(name => /^-?(p|m)[trblxy]?-|^border/.test(name))).toEqual([]);
  });

  it('keeps room around the trail for the focus ring of a crumb', () => {
    render(TopBarFixture, { config, shownSidebar: holder(runners) });

    expect(nav()).toHaveClass('py-1', '-my-1', 'pl-3', '-ml-3');
  });

  describe('the fold of a trail that does not fit', () => {
    // Root 16, Runners 60, builder-1 70, Jobs 40, #j1 50. A separator, the button: 16. No gap in jsdom.
    const WIDTHS = [16, 60, 70, 40, 50];
    const FULL = 236 + 4 * 16;
    // Room for `[R] › … › Jobs › #j1` (170), not for `[R] › … › builder-1 › Jobs › #j1` (256).
    const NARROW = 200;
    const layout = { available: 0 };
    let observers: ((entries: unknown[]) => void)[] = [];

    const widthOf = (element: Element): number => {
      if (element.matches('[data-slot="breadcrumb-list"]')) return layout.available;
      if (element.matches('[data-measure="separator"], [data-measure="fold"]')) return 16;
      if (!element.matches('[data-measure="crumb"]')) return 0;
      const crumbs = [...(element.parentElement?.querySelectorAll('[data-measure="crumb"]') ?? [])];
      return WIDTHS[crumbs.indexOf(element)] ?? 0;
    };

    const resize = (available: number) => {
      layout.available = available;
      // No entry: the menu of the fold reads the entries of its own observer.
      observers.forEach(measure => measure([]));
      flushSync();
    };

    /** The items of the row that shows, by their text or as the fold button. */
    const row = () =>
      [
        ...document.querySelectorAll(
          '[data-slot="breadcrumb-item"], [data-slot="breadcrumb-ellipsis"]',
        ),
      ].map(item =>
        item.matches('[data-slot="breadcrumb-ellipsis"]') ? '…' : item.textContent?.trim(),
      );
    const foldButton = () => screen.getByRole('button', { name: 'Show hidden levels' });

    beforeEach(() => {
      navigator.restore();
      navigator = installTestNavigator({
        pathname: '/acme/runners/1/jobs/j1',
        trail: [
          crumb('Runners', '/acme/runners'),
          crumb('builder-1', '/acme/runners/1'),
          crumb('Jobs', '/acme/runners/1/jobs'),
          crumb('#j1', '/acme/runners/1/jobs/j1'),
        ],
      });
      layout.available = NARROW;
      observers = [];
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback: (entries: unknown[]) => void) {
            observers.push(callback);
          }
          observe = vi.fn();
          unobserve = vi.fn();
          disconnect = vi.fn();
        },
      );
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ) {
        return { width: widthOf(this) } as DOMRect;
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    });

    it('puts the levels that do not fit into a button at the place of the first hidden one', () => {
      render(TopBarFixture, { config, shownSidebar: holder(runners) });

      expect(row()).toEqual(['Machines', '…', 'Jobs', '#j1']);
      const separators = [...document.querySelectorAll('[data-slot="breadcrumb-separator"]')];
      expect(separators).toHaveLength(4);
      expect(separators[0]).toHaveClass('hidden');
      expect(foldButton()).toHaveClass('size-6', '-mx-1', 'rounded-md');
      expect(foldButton().querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    });

    it('shows the full path again when the bar is wide enough', () => {
      render(TopBarFixture, { config, shownSidebar: holder(runners) });

      resize(FULL);

      expect(row()).toEqual(['Machines', 'Runners', 'builder-1', 'Jobs', '#j1']);
      expect(screen.queryByRole('button', { name: 'Show hidden levels' })).toBeNull();
    });

    it('keeps a copy of the full row out of the accessibility tree and of the tab order', () => {
      render(TopBarFixture, { config, shownSidebar: holder(runners) });
      const copy = nav()?.querySelector('[data-slot="breadcrumb-measure"]');

      expect(copy).toHaveAttribute('aria-hidden', 'true');
      expect(copy).toHaveAttribute('inert');
      expect(copy).toHaveClass('invisible', 'absolute');
      expect(copy?.querySelectorAll('[data-measure="crumb"]')).toHaveLength(5);
      expect(copy?.querySelector('a, button, [tabindex]')).toBeNull();
    });

    it('opens the hidden levels with the keyboard, as links in path order, and gives the focus back on Escape', async () => {
      const user = userEvent.setup();
      const followed: string[] = [];
      const follow = (event: MouseEvent) => {
        const link = (event.target as Element).closest('a');
        if (!link) return;
        event.preventDefault();
        followed.push(link.getAttribute('href') ?? '');
      };
      document.addEventListener('click', follow);
      render(TopBarFixture, { config, shownSidebar: holder(runners) });

      await user.tab();
      await user.tab();
      expect(foldButton()).toHaveFocus();
      await user.keyboard('{Enter}');

      const links = screen.getAllByRole('menuitem', { hidden: true });
      expect(links.map(link => [link.textContent?.trim(), link.getAttribute('href')])).toEqual([
        ['Runners', '/acme/runners'],
        ['builder-1', '/acme/runners/1'],
      ]);
      expect(links.every(link => link.tagName === 'A')).toBe(true);

      await user.keyboard('{Escape}');
      expect(foldButton()).toHaveAttribute('aria-expanded', 'false');
      await waitFor(() => expect(foldButton()).toHaveFocus());

      await user.keyboard('{Enter}');
      await user.keyboard('{ArrowDown}');
      await user.keyboard('{Enter}');
      expect(followed).toHaveLength(1);
      expect(['/acme/runners', '/acme/runners/1']).toContain(followed[0]);
      document.removeEventListener('click', follow);
    });

    it('makes one fold button when a label changes in the middle of the hidden run', () => {
      const names = new SvelteMap([['runner', 'builder-1']]);
      navigator.restore();
      navigator = installTestNavigator({
        pathname: '/acme/runners/1/jobs/j1',
        trail: [
          crumb('Runners', '/acme/runners'),
          { breadcrumb: () => ({ label: names.get('runner') ?? '' }), pathname: '/acme/runners/1' },
          crumb('Jobs', '/acme/runners/1/jobs'),
          crumb('#j1', '/acme/runners/1/jobs/j1'),
        ],
      });
      // Room for `[R] › … › #j1` (114), not for `[R] › … › Jobs › #j1` (170).
      layout.available = 120;
      render(TopBarFixture, { config, shownSidebar: holder(runners) });
      expect(row()).toEqual(['Machines', '…', '#j1']);

      names.set('runner', 'builder-one');
      flushSync();

      expect(row()).toEqual(['Machines', '…', '#j1']);
      expect(document.querySelectorAll('[data-slot="breadcrumb-ellipsis"]')).toHaveLength(1);
    });

    it('shows the fold button alone when the current crumb gets less than 32 px, the current level last in the menu', async () => {
      const user = userEvent.setup();
      // The button (16) and the joint (16) leave 30 px for `#j1`.
      layout.available = 62;
      render(TopBarFixture, { config, shownSidebar: holder(runners) });

      expect(row()).toEqual(['…']);
      expect(document.querySelector('[data-slot="breadcrumb-separator"]')).toHaveClass('hidden');
      await user.click(foldButton());

      const items = screen.getAllByRole('menuitem', { hidden: true });
      expect(items.map(item => item.textContent?.trim())).toEqual([
        'Machines',
        'Runners',
        'builder-1',
        'Jobs',
        '#j1',
      ]);
      const page = items.at(-1);
      expect(page?.tagName).toBe('SPAN');
      expect(page).toHaveAttribute('aria-current', 'page');
      expect(page).not.toHaveAttribute('href');
      expect(items.slice(0, -1).every(item => item.tagName === 'A')).toBe(true);
    });

    it('keeps the icon root of a trail of two crumbs and cuts the current crumb', () => {
      navigator.restore();
      navigator = installTestNavigator({ pathname: '/acme/runners', trail: [] });
      // Root 16, Runners 60: 40 px for `Runners` after the root.
      layout.available = 72;
      render(TopBarFixture, { config, shownSidebar: holder(runners) });

      expect(row()).toEqual(['Machines', 'Runners']);
      expect(screen.queryByRole('button', { name: 'Show hidden levels' })).toBeNull();
    });

    it('gives the focus to the crumb of the first level when the button goes while its menu is open', async () => {
      const user = userEvent.setup();
      render(TopBarFixture, { config, shownSidebar: holder(runners) });
      await user.click(foldButton());
      expect(foldButton()).toHaveAttribute('aria-expanded', 'true');

      resize(FULL);
      await Promise.resolve();

      expect(screen.queryByRole('button', { name: 'Show hidden levels' })).toBeNull();
      expect(within(nav() as HTMLElement).getByRole('link', { name: 'Runners' })).toHaveFocus();
    });

    it('keeps the menu open and the focus in the trail when the button stays', async () => {
      const user = userEvent.setup();
      render(TopBarFixture, { config, shownSidebar: holder(runners) });
      await user.click(foldButton());

      // `[R] › … › builder-1 › Jobs › #j1`: the button stays.
      resize(256);
      await Promise.resolve();

      expect(row()).toEqual(['Machines', '…', 'builder-1', 'Jobs', '#j1']);
      expect(foldButton()).toHaveAttribute('aria-expanded', 'true');
      expect(document.activeElement === document.body).toBe(false);
    });

    it('plays no fade when the trail folds at its first paint', async () => {
      render(TopBarFixture, { config, shownSidebar: holder(runners) });
      await tick();

      expect(row()).toContain('…');
      expect(animated()).toEqual([]);
    });

    it('plays no fade of an item that comes when only the step changes', async () => {
      render(TopBarFixture, { config, shownSidebar: holder(runners) });

      resize(FULL);
      await tick();
      resize(NARROW);
      await tick();

      expect(row()).toEqual(['Machines', '…', 'Jobs', '#j1']);
      expect(animated()).toEqual([]);
    });

    it('fades in the new crumbs and the fold button that come with a new trail', async () => {
      const { rerender } = render(TopBarFixture, {
        config,
        shownSidebar: holder({ ready: true, source: { root: machines, panel: { name: undefined } } }),
      });

      await rerender({ config, shownSidebar: holder(runners) });
      await tick();

      expect(row()).toEqual(['Machines', '…', 'Jobs', '#j1']);
      const ellipsis = document.querySelector('[data-slot="breadcrumb-ellipsis"]');
      const [root, ...added] = items();
      expect(animated()).not.toContain(root);
      for (const item of [ellipsis, ...added]) expect(animated()).toContain(item);
    });
  });
});

describe('"Copy link" in the top bar', () => {
  const matchMedia = window.matchMedia;
  const onPhone = () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('max-width'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  };
  const open = (pathname: string, trail: TrailCrumb[]) => {
    navigator.restore();
    navigator = installTestNavigator({ pathname, trail, share: true });
    render(TopBarFixture, { config });
  };
  const button = () => within(banner()).queryByRole('button', { name: 'Copy link' });
  const job = [crumb('Runners', '/acme/runners'), crumb('builder-1', '/acme/runners/1')];

  afterEach(() => (window.matchMedia = matchMedia));

  it('is a button after the trail on a large screen', () => {
    open('/acme/runners/1', job);

    expect(button()).toBeInTheDocument();
    expect(document.querySelector('[data-slot="breadcrumb-fold"]')).toBeNull();
  });

  it('is the last item of the fold menu on a phone with more than two levels', async () => {
    onPhone();
    const writeText = vi.fn().mockResolvedValue(undefined);
    open('/acme/runners/1', job);
    const user = userEvent.setup();
    vi.spyOn(window.navigator.clipboard, 'writeText').mockImplementation(writeText);

    expect(button()).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Show hidden levels' }));
    const menu = await screen.findAllByRole('menuitem', { hidden: true });
    expect(menu.at(-1)).toHaveTextContent('Copy link');
    expect(menu.at(-1)?.previousElementSibling).toHaveAttribute('role', 'separator');

    await user.click(menu.at(-1)!);
    expect(writeText).toHaveBeenCalledExactlyOnceWith(window.location.href);
  });

  it('stays in the bar on a phone with one or two levels', () => {
    onPhone();
    open('/acme/runners', [crumb('Runners', '/acme/runners')]);

    expect(button()).toBeInTheDocument();
  });
});
