import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { flushSync, tick } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { render, screen, within } from '@testing-library/svelte';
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
    expect(root).not.toHaveAttribute('title');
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
    expect(job.querySelector('[title]')).toBeNull();
    await userEvent.hover(job);
    expect(await findTooltip()).toHaveTextContent('Job #full-a5ff80e2');
  });

  it('gives a label with no tooltip its full text as a title', () => {
    render(TopBarFixture, { config, shownSidebar: holder(runners) });

    expect(nav()?.querySelector('[aria-current="page"] span')).toHaveAttribute(
      'title',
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
      const name = entity.querySelector('span[title="Prelude"]') as HTMLElement;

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
    const cell = banner().querySelector('.min-w-0.flex-1');
    expect(cell).not.toBeNull();
    expect(nav()).toBeNull();
    expect(cell?.nextElementSibling).toHaveTextContent('bar');

    await rerender({ config, shownSidebar: holder(runners) });

    expect(banner().querySelector('.min-w-0.flex-1')).toBe(cell);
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
});
