import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import BellIcon from '@lucide/svelte/icons/bell';
import { render } from '@test/render.ts';
import HighlightCard from './HighlightCard.svelte';

const props = {
  icon: BellIcon,
  title: 'Waiting queues under control',
  description: 'A pipeline keeps at most 30 waiting jobs.',
};

describe('HighlightCard', () => {
  it('opens its link from the link, with the keyboard too', async () => {
    const open = vi.fn();
    render(HighlightCard, { ...props, link: { label: 'Open the inbox', open } });

    const link = screen.getByRole('button', { name: 'Open the inbox' });
    await userEvent.click(link);
    link.focus();
    await userEvent.keyboard('{Enter}');

    expect(open).toHaveBeenCalledTimes(2);
  });

  // The keyboard brings the control into view, not the card: it must have the size of the card.
  it('covers the card with its control, which the label names one time', () => {
    render(HighlightCard, { ...props, link: { label: 'Open the inbox', open: vi.fn() } });

    const link = screen.getByRole('button', { name: 'Open the inbox' });

    expect(link).toHaveClass('absolute', '-inset-px');
    expect(link).toBeEmptyDOMElement();
    expect(screen.getByText('Open the inbox').closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('has no control with no link', () => {
    render(HighlightCard, props);

    expect(screen.getByRole('heading', { level: 3, name: props.title })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('takes the level of its title in the page, and underlines the words of a search', () => {
    render(HighlightCard, { ...props, level: 4, words: ['queues'] });

    const title = screen.getByRole('heading', { level: 4 });
    expect(title.querySelector('span.underline')).toHaveTextContent('queues');
  });
});
