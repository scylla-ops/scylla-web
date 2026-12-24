import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findTooltip, render, textSnippet } from '@test/render.ts';
import PageAction from './PageAction.svelte';
import PageHeader from './PageHeader.svelte';
import Fixture from './PageHeader.fixture.svelte';

const header = () => document.querySelector<HTMLElement>('[data-slot="page-header"]')!;

describe('PageHeader', () => {
  it('gives the page its one title, with the text under it', () => {
    render(PageHeader, { title: 'Users', description: 'Everyone on this server.' });

    expect(screen.getByRole('heading', { level: 1, name: 'Users' })).toBeInTheDocument();
    expect(within(header()).getByText('Everyone on this server.')).toBeInTheDocument();
  });

  it('is read in the order title, text, other actions, main action', () => {
    render(Fixture);

    const parts = ['Runners', 'id-1', 'Import', 'New runner'].map(text => screen.getByText(text));
    parts.slice(1).forEach((part, index) => {
      expect(
        parts[index].compareDocumentPosition(part) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });

  it('puts the other actions under a long title at each width, and beside a short one', async () => {
    const view = render(Fixture, { title: 'Deploy' });
    const box = screen.getByRole('button', { name: 'Import' }).parentElement!;
    expect(box).toHaveClass('@lg/page-header:row-start-1');

    await view.rerender({ title: 'Build and publish the images of each service '.repeat(2) });
    expect(box).not.toHaveClass('@lg/page-header:row-start-1');
    expect(box).toHaveClass('col-span-full');
  });

  it('hides the box of the actions when a person has none', () => {
    render(Fixture, { empty: true });

    for (const part of ['page-header-secondary', 'page-header-pinned']) {
      const box = header().querySelector(`[data-part="${part}"]`);
      expect(box).toHaveClass('[&:not(:has(*))]:hidden');
      expect(box?.childElementCount).toBe(0);
    }
  });

  it('shows a bar for a title that loads, and keeps the actions', () => {
    render(PageHeader, { title: 'api', loading: true, pinned: textSnippet('Menu') });

    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    // The bar of the title, and the one of the text.
    expect(header().querySelectorAll('[data-slot="skeleton"]')).toHaveLength(2);
    expect(screen.getByText('Menu')).toBeInTheDocument();
  });

  it('shows the real text while the title loads, when it needs no data', () => {
    render(PageHeader, { title: '', loading: true, description: 'What the runner does.' });

    expect(screen.getByText('What the runner does.')).toBeInTheDocument();
    expect(header().querySelectorAll('[data-slot="skeleton"]')).toHaveLength(1);
  });

  it('is the container, and its grid the one child: a container cannot query itself', () => {
    render(PageHeader, { title: 'Users' });

    expect(header()).toHaveClass('@container/page-header');
    expect(header().children).toHaveLength(1);
  });
});

describe('PageAction', () => {
  it('shows its label on a wide screen, with an icon only when it has one', () => {
    render(PageAction, { label: 'New runner' });

    const button = screen.getByRole('button', { name: 'New runner' });
    expect(button).not.toHaveClass('size-11');
    expect(button.querySelector('svg')).toBeNull();
  });

  it('is an icon of 44 px with its name on a phone', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(PageAction, { label: 'New runner' });

    const button = screen.getByRole('button', { name: 'New runner' });
    expect(button).toHaveClass('size-11');
    expect(within(button).getByText('New runner')).toHaveClass('sr-only');
    expect(button.querySelector('svg')).not.toBeNull();
  });

  it('says why it is off for a person without the permission', async () => {
    const onclick = vi.fn();
    render(PageAction, {
      label: 'New runner',
      allowed: false,
      deniedReason: 'Ask an owner.',
      onclick,
    });

    const button = screen.getByRole('button', { name: 'New runner' });
    await userEvent.click(button);
    await userEvent.hover(button);

    expect(onclick).not.toHaveBeenCalled();
    expect(await findTooltip()).toHaveTextContent('Ask an owner.');
  });
});
