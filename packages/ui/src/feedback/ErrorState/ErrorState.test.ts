import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expectNoLayoutShift } from '@test/layout.ts';
import { render, textSnippet } from '@test/render.ts';
import ErrorState from './ErrorState.svelte';

describe('ErrorState', () => {
  it('falls back to a generic title and message', () => {
    render(ErrorState);

    expect(
      screen.getByRole('heading', { level: 2, name: 'Something went wrong' }),
    ).toBeInTheDocument();
    expect(screen.getByText("We couldn't load this content.")).toBeInTheDocument();
  });

  it('shows the caller title and message instead', () => {
    render(ErrorState, { title: 'Nothing loaded', message: "We couldn't load the triggers" });

    expect(screen.getByText('Nothing loaded')).toBeInTheDocument();
    expect(screen.getByText("We couldn't load the triggers")).toBeInTheDocument();
    expect(screen.queryByText("We couldn't load this content.")).toBeNull();
  });

  it('has a neutral tile and the icon of no network when the user is offline', () => {
    const { container } = render(ErrorState, { offline: true });

    const tile = container.querySelector('svg.lucide-wifi-off')?.parentElement;
    expect(tile).toHaveClass('bg-muted', 'text-muted-foreground');
    expect(tile).not.toHaveClass('text-destructive');
    expect(container.querySelector('svg.lucide-circle-alert')).toBeNull();
  });

  it('is announced as an alert, with the red on the icon tile and not on the title', () => {
    const { container } = render(ErrorState);

    expect(screen.getByRole('alert')).toHaveAttribute('data-slot', 'error-state');
    expect(container.querySelector('svg.lucide-circle-alert')?.parentElement).toHaveClass(
      'text-destructive',
    );
    expect(screen.getByRole('heading')).not.toHaveClass('text-destructive');
  });

  it('shows no button without a retry: a new try would give the same answer', () => {
    render(ErrorState);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('runs the retry when the user clicks "Try again"', async () => {
    const onRetry = vi.fn();
    render(ErrorState, { onRetry });

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('does not send the form that it is in', () => {
    render(ErrorState, { onRetry: vi.fn() });

    expect(screen.getByRole('button', { name: 'Try again' })).toHaveAttribute('type', 'button');
  });

  it('marks "Try again" busy while the retry runs, and the button keeps its size', async () => {
    const { rerender } = render(ErrorState, { onRetry: vi.fn() });
    const button = screen.getByRole('button', { name: 'Try again' });

    await expectNoLayoutShift(() => rerender({ onRetry: vi.fn(), retrying: true }), button);

    expect(screen.getByRole('button', { name: 'Try again' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    expect(button.querySelector('svg.animate-spin')).toBeInTheDocument();
  });

  it('keeps "Try again" focusable while the retry runs, and a click then starts no second try', async () => {
    const onRetry = vi.fn();
    const { rerender } = render(ErrorState, { onRetry });
    const button = screen.getByRole('button', { name: 'Try again' });
    button.focus();

    await rerender({ onRetry, retrying: true });

    // A browser moves the focus off a `disabled` button: the busy button must not be one.
    expect(button).not.toBeDisabled();
    expect(button).toHaveFocus();
    await userEvent.click(button);
    expect(onRetry).not.toHaveBeenCalled();

    await rerender({ onRetry, retrying: false });

    expect(button).not.toHaveAttribute('aria-disabled');
    expect(button).toHaveFocus();
    await userEvent.click(button);
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('shows one busy sign while the retry runs: the icon keeps its place, hidden, and one spinner takes the center', async () => {
    const { rerender } = render(ErrorState, { onRetry: vi.fn() });

    await rerender({ onRetry: vi.fn(), retrying: true });

    const button = screen.getByRole('button', { name: 'Try again' });
    expect(button.querySelector('svg.lucide-rotate-cw')).toHaveClass('invisible');
    const spinners = button.querySelectorAll('svg.animate-spin');
    expect(spinners).toHaveLength(1);
    expect(spinners[0]).toHaveClass('absolute', 'inset-0', 'm-auto');
    expect(button).toHaveClass('relative');
  });

  it('keeps the title and the message of the failure while the retry runs, then follows the props again', async () => {
    const onRetry = vi.fn();
    const { rerender } = render(ErrorState, {
      onRetry,
      title: 'Nothing loaded',
      message: 'The server is down',
    });

    // A page gives `query.error?.message`: it is `undefined` while the new try runs.
    await rerender({ onRetry, retrying: true, title: 'Nothing loaded', message: undefined });

    expect(screen.getByText('The server is down')).toBeInTheDocument();
    expect(screen.queryByText("We couldn't load this content.")).toBeNull();

    await rerender({ onRetry, retrying: false, title: 'Still nothing', message: 'Timed out' });

    expect(screen.getByRole('heading', { name: 'Still nothing' })).toBeInTheDocument();
    expect(screen.getByText('Timed out')).toBeInTheDocument();
  });

  it('gives the compact form an h3 and a small button, with no minimum height', () => {
    render(ErrorState, { size: 'compact', onRetry: vi.fn() });

    const box = screen.getByRole('alert');
    expect(box).toHaveAttribute('data-size', 'compact');
    expect(box).not.toHaveClass('min-h-72');
    // A fixed line box: the state has one height in a page, a card and a table.
    expect(screen.getByRole('heading', { level: 3 })).toHaveClass('leading-5');
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveAttribute('data-size', 'sm');
  });

  it('renders the children under the action', () => {
    render(ErrorState, { onRetry: vi.fn(), children: textSnippet('Trace 42') });

    const action = screen.getByRole('button', { name: 'Try again' });
    const detail = screen.getByText('Trace 42');
    expect(action.compareDocumentPosition(detail) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
