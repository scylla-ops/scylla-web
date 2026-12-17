import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import { msg } from '@lingui/core/macro';
import { ShieldCheckIcon } from '@lucide/svelte';
import type { NavSectionDefinition, TrailCrumb } from '@scylla/core-sdk';
import { installTestNavigator } from '@test/navigator.ts';
import type { NavEntry } from '../../routing/compilation/nav-entries.ts';
import type { ShellConfig } from '../shell-config.ts';
import Bar from '../__test__/Bar.fixture.svelte';
import Stub from '../__test__/Stub.fixture.svelte';
import SpaceFrameFixture from './SpaceFrame.fixture.svelte';

const crumb = (label: string, pathname: string): TrailCrumb => ({
  breadcrumb: () => ({ label }),
  pathname,
});

const inAdmin = (title: string, url: string): NavEntry => ({
  section: 'instance',
  title: { id: title, message: title },
  mount: 'admin',
  url,
  pattern: ['admin', url],
});

const section = {
  id: 'instance',
  title: msg`Instance administration`,
  space: { icon: ShieldCheckIcon, bar: Bar },
} satisfies NavSectionDefinition;

const config = (ready = true): ShellConfig => ({
  entries: [inAdmin('Users', 'users'), inAdmin('Roles', 'roles')],
  sections: [section],
  contributions: [],
  ...(!ready && { access: { ready: () => false, can: () => true, guard: Stub as never } }),
});

const spaceBar = () => document.querySelector<HTMLElement>('[data-slot="space-bar"]');
const nav = () => document.querySelector<HTMLElement>('[data-slot="breadcrumb"]');
const items = () =>
  [...document.querySelectorAll('[data-slot="breadcrumb-item"]')].map(item =>
    item.textContent?.trim(),
  );

let navigator: ReturnType<typeof installTestNavigator>;
const matchMedia = window.matchMedia;

const at = (pathname: string, trail: TrailCrumb[]) => {
  navigator.restore();
  navigator = installTestNavigator({ pathname, trail });
};

beforeEach(() => {
  navigator = installTestNavigator();
});

afterEach(() => {
  window.matchMedia = matchMedia;
  navigator.restore();
});

describe('the trail of a space', () => {
  it('shows a list page alone, as the current crumb, with no root and no link', () => {
    at('/admin/users', [crumb('Users', '/admin/users')]);
    render(SpaceFrameFixture, { config: config(), section });

    expect(items()).toEqual(['Users']);
    const current = nav()?.querySelector('[aria-current="page"]');
    expect(current).toHaveTextContent('Users');
    expect(current).not.toHaveAttribute('tabindex');
    expect(current?.tagName).toBe('SPAN');
    expect(nav()?.querySelector('a')).toBeNull();
    expect(nav()).not.toHaveTextContent('Instance administration');
  });

  it('gives the page as a link, then the name of the user, the last one current', () => {
    at('/admin/users/u1', [
      crumb('Users', '/admin/users'),
      crumb('Ada Lovelace', '/admin/users/u1'),
    ]);
    render(SpaceFrameFixture, { config: config(), section });

    expect(items()).toEqual(['Users', 'Ada Lovelace']);
    expect(within(nav() as HTMLElement).getByRole('link', { name: 'Users' })).toHaveAttribute(
      'href',
      '/admin/users',
    );
    expect(nav()?.querySelector('[aria-current="page"]')).toHaveTextContent('Ada Lovelace');
  });

  it('puts the trail first in the bar of the space, before the bar of the section, in the free room', () => {
    at('/admin/roles', [crumb('Roles', '/admin/roles')]);
    render(SpaceFrameFixture, { config: config(), section });

    const cell = spaceBar()?.firstElementChild;
    expect(cell).toHaveClass('min-w-0', 'flex-1');
    expect(cell).toContainElement(nav());
    expect(cell?.nextElementSibling).toHaveTextContent('bar');
  });

  it('keeps the title of the space as plain text, with its icon', () => {
    at('/admin/roles', [crumb('Roles', '/admin/roles')]);
    render(SpaceFrameFixture, { config: config(), section });

    const title = document.querySelector<HTMLElement>('[data-slot="space-title"]');
    expect(within(title as HTMLElement).getByRole('heading')).toHaveTextContent(
      'Instance administration',
    );
    expect(within(title as HTMLElement).queryByRole('link')).toBeNull();
  });

  it('shows no crumb for an address with no page, and keeps the bar', () => {
    at('/admin/lost', []);
    render(SpaceFrameFixture, { config: config(), section });

    expect(nav()).toBeNull();
    expect(spaceBar()?.firstElementChild).toHaveClass('min-w-0', 'flex-1');
    expect(spaceBar()).toHaveTextContent('bar');
  });

  it('shows a skeleton in place of the trail while the access is not ready', () => {
    at('/admin/users', [crumb('Users', '/admin/users')]);
    render(SpaceFrameFixture, { config: config(false), section });

    expect(nav()).toBeNull();
    expect(spaceBar()?.querySelector('[data-slot="skeleton"]')).toHaveClass('h-4', 'w-32');
  });

  it('shows no trail on a phone, and keeps the bar', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    at('/admin/users', [crumb('Users', '/admin/users')]);
    render(SpaceFrameFixture, { config: config(), section });

    expect(nav()).toBeNull();
    expect(screen.getByText('bar')).toBeInTheDocument();
  });
});
