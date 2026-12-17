import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { tick } from 'svelte';
import { render, screen, within } from '@testing-library/svelte';
import { msg } from '@lingui/core/macro';
import type { TrailCrumb } from '@scylla/core-sdk';
import { installTestNavigator } from '@test/navigator.ts';
import type { ShownSidebarHolder } from '../AppSidebar/shown-sidebar.state.svelte.ts';
import type { ShellConfig } from '../shell-config.ts';
import Bar from '../__test__/Bar.fixture.svelte';
import type { ShownSidebar } from './breadcrumbs.ts';
import TopBarFixture from './TopBar.fixture.svelte';

const crumb = (label: string, pathname: string): TrailCrumb => ({
  breadcrumb: () => ({ label }),
  pathname,
});

const config: ShellConfig = {
  entries: [],
  sections: [{ id: 'main', title: msg`Main` }],
  contributions: [{ topBarEnd: [Bar] }],
};

/** A holder with a fixed value, as the double sidebar gives it. */
const holder = (current: ShownSidebar): ShownSidebarHolder => ({
  show: () => () => undefined,
  current,
});

const runners: ShownSidebar = {
  ready: true,
  root: { title: 'Machines', row: { title: 'Runners', href: '/acme/runners' } },
};

const banner = () => screen.getByRole('banner');
const nav = () => document.querySelector('[data-slot="breadcrumb"]');
const animated = () => vi.mocked(Element.prototype.animate).mock.contexts;

let navigator: ReturnType<typeof installTestNavigator>;

beforeEach(() => {
  navigator = installTestNavigator({
    pathname: '/acme/runners/1',
    trail: [crumb('Runners', '/acme/runners'), crumb('Runner', '/acme/runners/1')],
  });
});

afterEach(() => {
  navigator.restore();
});

describe('the crumbs of the top bar', () => {
  it('shows a skeleton in place of the crumbs while the access is not ready on a large screen', () => {
    render(TopBarFixture, { config, shownSidebar: holder({ ready: false }) });

    expect(nav()).toBeNull();
    expect(banner().querySelector('[data-slot="skeleton"]')).toHaveClass('h-4', 'w-32');
  });

  it('shows the crumbs of the route with no value of the double sidebar (a phone)', () => {
    const none: ShownSidebarHolder = { show: () => () => undefined, current: undefined };
    render(TopBarFixture, { config, shownSidebar: none });

    expect(nav()).not.toBeNull();
    expect(banner().querySelector('[data-slot="skeleton"]')).toBeNull();
    expect(within(nav() as HTMLElement).getByText('Runner')).toBeInTheDocument();
  });

  it('keeps the place of the crumbs with no crumb, before the end of the bar, and the same node when a crumb comes', async () => {
    const empty: ShownSidebar = {
      ready: true,
      root: { title: 'Library', row: { title: 'Library', href: '/acme/runners/1' } },
    };
    const { rerender } = render(TopBarFixture, { config, shownSidebar: holder(empty) });
    const cell = banner().querySelector('.min-w-0.flex-1');
    expect(cell).not.toBeNull();
    expect(nav()).toBeNull();
    expect(cell?.nextElementSibling).toHaveTextContent('bar');

    await rerender({ config, shownSidebar: holder(runners) });

    expect(banner().querySelector('.min-w-0.flex-1')).toBe(cell);
    expect(cell).toContainElement(nav() as HTMLElement);
    expect(cell?.nextElementSibling).toHaveTextContent('bar');
  });

  it('fades the crumbs in when they come after the skeleton', async () => {
    const { rerender } = render(TopBarFixture, { config, shownSidebar: holder({ ready: false }) });

    await rerender({ config, shownSidebar: holder(runners) });
    await tick();

    expect(nav()).not.toBeNull();
    expect(animated()).toContain(nav());
  });

  it('plays no fade at the first paint of the crumbs', async () => {
    render(TopBarFixture, { config, shownSidebar: holder(runners) });
    await tick();

    expect(nav()).not.toBeNull();
    expect(animated()).not.toContain(nav());
  });

  it('plays no fade with the rule of the phone', async () => {
    const empty: ShownSidebar = {
      ready: true,
      root: { title: 'Runner', row: { title: 'Runner', href: '/acme/runners/1' } },
    };
    const { rerender } = render(TopBarFixture, { config, shownSidebar: holder(empty) });
    expect(nav()).toBeNull();

    const none: ShownSidebarHolder = { show: () => () => undefined, current: undefined };
    await rerender({ config, shownSidebar: none });
    await tick();

    expect(nav()).not.toBeNull();
    expect(animated()).not.toContain(nav());
  });

  it('gives a link crumb the focus ring of the design system, with no change of its box', () => {
    render(TopBarFixture, { config, shownSidebar: holder(runners) });
    const link = within(nav() as HTMLElement).getByRole('link', { name: 'Runners' });

    expect(link).toHaveClass('outline-hidden', 'focus-visible:ring-2', 'focus-visible:ring-ring');
    // A ring is a shadow: it adds no padding, margin or border that moves the crumbs.
    expect([...link.classList].filter(name => /^-?(p|m)[trblxy]?-|^border/.test(name))).toEqual([]);
  });

  it('plays no fade after the skeleton with reduced motion', async () => {
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = vi.fn((query: string) => ({
      ...matchMedia(query),
      matches: query === '(prefers-reduced-motion: reduce)',
    }));
    const { rerender } = render(TopBarFixture, { config, shownSidebar: holder({ ready: false }) });

    await rerender({ config, shownSidebar: holder(runners) });
    await tick();

    expect(nav()).not.toBeNull();
    expect(animated()).not.toContain(nav());
  });
});
