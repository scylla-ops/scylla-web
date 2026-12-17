import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import BotIcon from '@lucide/svelte/icons/bot';
import PlayIcon from '@lucide/svelte/icons/play';
import { render } from '@test/render.ts';
import EmptyState from './EmptyState.svelte';

const props = { icon: BotIcon, title: 'Title', description: 'Body' };

describe('EmptyState', () => {
  it('keeps the text and the button out of the block of the title, so that a long text does not move the title', () => {
    render(EmptyState, { ...props, action: { label: 'Add', onSelect: vi.fn() } });

    const block = screen.getByRole('heading', { name: 'Title' }).parentElement;

    expect(block).not.toContainElement(screen.getByText('Body'));
    expect(block).not.toContainElement(screen.getByRole('button', { name: 'Add' }));
  });

  it('runs the action when the user clicks its button', async () => {
    const onSelect = vi.fn();
    render(EmptyState, { ...props, action: { label: 'Add', onSelect } });

    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('shows no button with no action: a person who may not add sees no button that never works', () => {
    render(EmptyState, props);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('keeps the full form a framed box with an h2 and a filled button', () => {
    const { container } = render(EmptyState, {
      ...props,
      action: { label: 'Add', onSelect: vi.fn() },
    });

    const box = container.querySelector('[data-slot="empty-state"]');
    expect(box).toHaveAttribute('data-size', 'default');
    expect(box).toHaveClass('border', 'min-h-72');
    expect(screen.getByRole('heading', { level: 2, name: 'Title' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toHaveAttribute('data-variant', 'default');
  });

  it('gives the compact form no frame, an h3 and an outline button: its container has the frame', () => {
    const { container } = render(EmptyState, {
      ...props,
      size: 'compact',
      action: { label: 'Clear', onSelect: vi.fn() },
    });

    const box = container.querySelector('[data-slot="empty-state"]');
    expect(box).toHaveAttribute('data-size', 'compact');
    expect(box).not.toHaveClass('border');
    expect(box).not.toHaveClass('min-h-72');
    // A fixed line box: the state has one height in a page, a card and a table.
    expect(screen.getByRole('heading', { level: 3, name: 'Title' })).toHaveClass('leading-5');
    expect(screen.getByRole('button', { name: 'Clear' })).toHaveAttribute(
      'data-variant',
      'outline',
    );
  });

  it('uses the title tag of the caller over the default of the form', () => {
    render(EmptyState, { ...props, size: 'compact', titleTag: 'h2' });
    expect(screen.getByRole('heading', { level: 2, name: 'Title' })).toBeInTheDocument();
  });

  it('shows the icon of the action, a plus by default', () => {
    const { container, unmount } = render(EmptyState, {
      ...props,
      action: { label: 'Add', onSelect: vi.fn() },
    });

    expect(container.querySelector('[data-part="empty-state-action"] svg')).toHaveClass(
      'lucide-plus',
    );
    unmount();

    const run = render(EmptyState, {
      ...props,
      action: { label: 'Run', onSelect: vi.fn(), icon: PlayIcon },
    });

    expect(run.container.querySelector('[data-part="empty-state-action"] svg')).toHaveClass(
      'lucide-play',
    );
  });
});
