import { flushSync } from 'svelte';
import { afterEach, describe, expect, it } from 'vitest';
import type { ShownSidebar } from '../TopBar/breadcrumbs.ts';
import { createShownSidebar, type ShownSidebarHolder } from './shown-sidebar.state.svelte.ts';

const machines: ShownSidebar = {
  ready: true,
  source: {
    root: { title: 'Machines', href: '/acme/runners' },
    row: { title: 'Runners', href: '/acme/runners' },
  },
};
const library: ShownSidebar = {
  ready: true,
  source: { root: { title: 'Library', href: '/acme/library' } },
};

let cleanup = () => {};

const holderIn = (): ShownSidebarHolder => {
  let holder!: ShownSidebarHolder;
  cleanup = $effect.root(() => {
    holder = createShownSidebar();
  });
  return holder;
};

afterEach(() => {
  cleanup();
});

describe('createShownSidebar', () => {
  it('has no value before a double sidebar shows, as on a phone', () => {
    const holder = holderIn();

    expect(holder.current).toBeUndefined();
  });

  it('follows the getter of the double sidebar, and has no value again after its detach', () => {
    const holder = holderIn();
    let shown = $state(machines);
    const detach = holder.show(() => shown);

    expect(holder.current).toEqual(machines);

    shown = { ready: false };
    flushSync();
    expect(holder.current).toEqual({ ready: false });

    detach();
    flushSync();
    expect(holder.current).toBeUndefined();
  });

  it('keeps the newer getter when an older one detaches', () => {
    const holder = holderIn();
    const detachOld = holder.show(() => machines);
    holder.show(() => library);

    detachOld();
    flushSync();

    expect(holder.current).toEqual(library);
  });
});
