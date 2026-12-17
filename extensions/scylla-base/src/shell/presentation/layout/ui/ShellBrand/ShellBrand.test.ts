import { afterEach, describe, expect, it, vi } from 'vitest';
import { flushSync, tick } from 'svelte';
import { screen } from '@testing-library/svelte';
import { contextStore } from '@platform/context';
import { SIDEBAR_FADE } from '@scylla/ui/primitives';
import { arrival } from '@base/features/login';
import { render } from '@test/render.ts';
import ShellBrandInRail from './ShellBrand.fixture.svelte';
import ShellBrand from './ShellBrand.svelte';

const logoLink = () => screen.getByRole('link', { name: 'Scylla: open the dashboard' });

afterEach(() => {
  arrival.reset();
  contextStore.getState().reset();
  vi.useRealTimers();
});

describe('ShellBrand', () => {
  it('links to the dashboard of the current workspace', () => {
    contextStore.getState().setWorkspace('w-1', 'Acme Corp', 'acme-corp');

    render(ShellBrand);

    expect(logoLink()).toHaveAttribute('href', '/acme-corp/dashboard');
  });

  it('follows a change of workspace', async () => {
    contextStore.getState().setWorkspace('w-1', 'Acme Corp', 'acme-corp');
    render(ShellBrand);

    contextStore.getState().setWorkspace('w-2', 'Globex Inc', 'globex-inc');
    await tick();

    expect(logoLink()).toHaveAttribute('href', '/globex-inc/dashboard');
  });

  it('builds the link from the name of a context saved before the slugs', () => {
    contextStore.getState().setWorkspace('w-1', 'Acme Corp');

    render(ShellBrand);

    expect(logoLink()).toHaveAttribute('href', '/acme-corp/dashboard');
  });

  it('links to the root, which picks a workspace, with no current workspace', () => {
    render(ShellBrand);

    expect(logoLink()).toHaveAttribute('href', '/');
  });

  it('keeps one mark of 18 px, the same node, when the rail opens and closes', async () => {
    const { container, rerender } = render(ShellBrandInRail, { open: false });
    const mark = container.querySelector('[data-slot="brand-mark"]');
    expect(mark).toHaveClass('size-4.5', 'shrink-0');
    expect(mark).toHaveAttribute('alt', 'Scylla');

    await rerender({ open: true });
    expect(container.querySelector('[data-slot="brand-mark"]')).toBe(mark);
    await rerender({ open: false });
    expect(container.querySelector('[data-slot="brand-mark"]')).toBe(mark);
    expect(container.querySelectorAll('[data-slot="brand-mark"]')).toHaveLength(1);
  });

  it('fades the wordmark with the labels of the rail rows, out of the flow, with no pointer event', () => {
    const { container } = render(ShellBrandInRail);

    const wordmark = container.querySelector('[data-slot="brand-wordmark"]');
    const layer = container.querySelector('[data-slot="brand-wordmark-layer"]');
    expect(wordmark).toContainElement(layer as HTMLElement);
    expect(layer).toHaveClass(...SIDEBAR_FADE.split(' '));
    expect(wordmark).toHaveClass('pointer-events-none', 'absolute', 'top-[-5px]', 'left-[7px]');
    // The mark of the lockup is cut: the dots show once.
    expect(layer).toHaveClass('[clip-path:inset(0_0_0_22px)]');
  });

  it('keeps the box of the arrival out of the motion of the wordmark', () => {
    const { container } = render(ShellBrandInRail, { open: false });

    const wordmark = container.querySelector('[data-slot="brand-wordmark"]');
    for (const name of SIDEBAR_FADE.split(' ')) {
      expect(wordmark).not.toHaveClass(name);
    }
    expect(wordmark?.className).not.toMatch(/translate|opacity|clip-path/);
  });

  it('makes the link wider on the open rail only, and keeps the mark at its place in it', () => {
    render(ShellBrandInRail);

    expect(logoLink()).toHaveClass('h-8', 'w-8', 'pl-[7px]', 'group-data-[state=expanded]:w-31');
    expect(logoLink()).not.toHaveClass('justify-center');
    expect(logoLink().className).not.toMatch(/transition-\[?width|transition-all/);
  });

  it('keeps the lockup in the DOM on the closed rail, where the mark of the sign-in lands', () => {
    const { container } = render(ShellBrandInRail, { open: false });

    const [light, dark] = [...container.querySelectorAll('[data-slot="brand-wordmark"] img')];
    expect(light).toBeInTheDocument();
    expect(dark).toHaveClass('hidden', 'dark:block');
    const lockupBox = new DOMRect(19, 13, 109.5, 36);
    const markBox = new DOMRect(19, 25, 18, 18);
    const wordmark = container.querySelector('[data-slot="brand-wordmark"]')!;
    wordmark.getBoundingClientRect = () => lockupBox;
    container.querySelector('[data-slot="brand-mark"]')!.getBoundingClientRect = () => markBox;

    expect(arrival.targetBox).toBe(lockupBox);
  });

  it('names the link once: the images of the lockup have no name', () => {
    const { container } = render(ShellBrandInRail);

    for (const image of container.querySelectorAll('[data-slot="brand-wordmark"] img')) {
      expect(image).toHaveAttribute('alt', '');
    }
    expect(logoLink()).toHaveAccessibleName('Scylla: open the dashboard');
  });

  it('hides the logo until the mark of the sign-in lands on it', () => {
    vi.useFakeTimers();
    vi.mocked(window.matchMedia).mockImplementation(
      query => ({ matches: query === '(min-width: 64rem)' }) as MediaQueryList,
    );
    render(ShellBrand);

    arrival.begin(() => undefined);
    vi.advanceTimersByTime(1000);
    flushSync();
    expect(logoLink()).toHaveClass('opacity-0');

    vi.advanceTimersByTime(3000 + 600);
    flushSync();
    expect(arrival.phase).toBe('arrived');
    expect(logoLink()).not.toHaveClass('opacity-0');
  });
});
