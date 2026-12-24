import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import PlusIcon from '@lucide/svelte/icons/plus';
import { render } from '@test/render.ts';
import WidgetState from './WidgetState.svelte';
import type { WidgetStateKind } from './widget-state.ts';

const stateOf = (container: HTMLElement) =>
  container.querySelector('[data-slot="widget-state"]')?.getAttribute('data-state');

describe('WidgetState', () => {
  it('announces a load and draws a skeleton, with no text of a state', () => {
    const { container } = render(WidgetState, { state: 'loading', size: 'l' });

    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    expect(container.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
    expect(screen.queryByText("Couldn't load")).toBeNull();
  });

  it('says that the server does not answer only when it does not', async () => {
    const { rerender } = render(WidgetState, { state: 'error', size: 'm', retrySeconds: 30 });
    expect(
      screen.getByText('Something went wrong on the server. Next try in 30 s.'),
    ).toBeInTheDocument();

    await rerender({ unreachable: true });
    expect(screen.getByText("We can't reach the server. Next try in 30 s.")).toBeInTheDocument();
  });

  it.each([
    ['error', "Couldn't load", "Something went wrong on the server."],
    ['empty', 'Nothing to show', 'No data matches the period or the scope of this widget.'],
    ['all-clear', 'All clear', 'Nothing needs you now.'],
    ['locked', 'You cannot see this data', 'Ask an admin for access.'],
    ['missing', 'This item is gone', 'It was deleted, or you no longer have access to it.'],
  ] as const)('gives the state %s a generic title and description', (state, title, description) => {
    const { container } = render(WidgetState, { state, size: 's' });

    expect(stateOf(container)).toBe(state);
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.getByText(description)).toBeInTheDocument();
  });

  it('shows the texts of the caller instead of the generic ones', () => {
    render(WidgetState, {
      state: 'empty',
      size: 'm',
      title: 'No jobs in this period',
      description: 'Change the period or the scope of the widget.',
    });

    expect(screen.getByText('No jobs in this period')).toBeInTheDocument();
    expect(screen.getByText('Change the period or the scope of the widget.')).toBeInTheDocument();
    expect(screen.queryByText('Nothing to show')).toBeNull();
  });

  it('runs its action from a button', async () => {
    const onSelect = vi.fn();
    render(WidgetState, { state: 'error', size: 's', action: { label: 'Retry', onSelect } });

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('draws the icon of the action, a retry by default', () => {
    const retry = render(WidgetState, {
      state: 'error',
      size: 's',
      action: { label: 'Retry', onSelect: vi.fn() },
    });

    expect(retry.getByRole('button', { name: 'Retry' }).querySelector('svg')).toHaveClass(
      'lucide-rotate-cw',
    );
    retry.unmount();

    render(WidgetState, {
      state: 'empty',
      size: 's',
      action: { label: 'Add a runner', onSelect: vi.fn(), icon: PlusIcon },
    });

    expect(screen.getByRole('button', { name: 'Add a runner' }).querySelector('svg')).toHaveClass(
      'lucide-plus',
    );
  });

  it.each<WidgetStateKind>(['error', 'missing'])(
    'gives the action of the state %s in the size xs the room of the icon, on the narrow grid only',
    state => {
      const { container } = render(WidgetState, {
        state,
        size: 'xs',
        action: { label: 'Retry', onSelect: vi.fn() },
      });

      expect(screen.getByRole('button', { name: 'Retry' })).toHaveClass(
        'hidden',
        '@max-3xl:inline-flex',
      );
      expect(container.querySelector('[data-slot="widget-state"] > span')).toHaveClass(
        '@max-3xl:hidden',
      );
    },
  );

  it.each(['xs', 's'] as const)(
    'keeps the description for a screen reader only in one narrow column (%s)',
    size => {
      render(WidgetState, { state: 'error', size });

      expect(screen.getByText("Something went wrong on the server.")).toHaveClass('@max-3xl:sr-only');
    },
  );

  it('shows the icon and the description over the full width of the narrow grid', () => {
    const { container } = render(WidgetState, { state: 'error', size: 'l' });

    expect(screen.getByText("Something went wrong on the server.")).not.toHaveClass('@max-3xl:sr-only');
    expect(container.querySelector('[data-slot="widget-state"] > span')).not.toHaveClass(
      '@max-3xl:hidden',
    );
  });

  // The legend of a chart takes the room of the icon: the button went out of the card.
  it('gives the room of the icon to the button in the size m of the narrow grid', () => {
    const { container } = render(WidgetState, { state: 'error', size: 'm' });

    expect(container.querySelector('[data-slot="widget-state"] > span')).toHaveClass(
      '@max-3xl:hidden',
    );
    expect(screen.getByText("Something went wrong on the server.")).not.toHaveClass('@max-3xl:sr-only');
  });

  it('gives the title two lines in the size xs, and the description to a screen reader', () => {
    render(WidgetState, {
      state: 'empty',
      size: 'xs',
      title: 'No run in this month',
      description: 'Choose a longer period.',
    });

    expect(screen.getByText('No run in this month')).toHaveClass('line-clamp-2');
    expect(screen.getByText('No run in this month')).not.toHaveClass('truncate');
    expect(screen.getByText('Choose a longer period.')).toHaveClass('sr-only');
  });

  it('keeps the title of an error in the size xs: the retry is an icon with a name', () => {
    render(WidgetState, {
      state: 'error',
      size: 'xs',
      action: { label: 'Retry', onSelect: vi.fn() },
    });

    expect(screen.getByRole('button', { name: 'Retry' })).toHaveTextContent('');
    expect(screen.getByText("Couldn't load").parentElement).not.toHaveClass('@max-3xl:sr-only');
  });

  it('gives the line to an action that says what is not there, in the size xs', () => {
    render(WidgetState, {
      state: 'empty',
      size: 'xs',
      title: 'No runner',
      action: { label: 'Add a runner', onSelect: vi.fn() },
    });

    expect(screen.getByRole('button')).toHaveTextContent('Add a runner');
    expect(screen.getByText('No runner').parentElement).toHaveClass('@max-3xl:sr-only');
  });
});
