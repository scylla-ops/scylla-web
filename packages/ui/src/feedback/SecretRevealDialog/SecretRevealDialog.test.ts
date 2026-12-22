import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render, textSnippet } from '@test/render.ts';
import SecretRevealDialog from './SecretRevealDialog.svelte';

const props = {
  open: true,
  title: 'Runner created',
  description: 'Copy the secret now.',
  secret: 'sk-super-secret',
  secretLabel: 'runner-1',
  onClose: vi.fn(),
};

const doneButton = () => screen.getByRole('button', { name: /done/i });
const revealButton = () => screen.getByRole('button', { name: /reveal/i });

describe('SecretRevealDialog', () => {
  it('starts with the secret blurred and Done disabled', () => {
    render(SecretRevealDialog, { ...props, onClose: vi.fn() });

    expect(doneButton()).toBeDisabled();
    expect(revealButton()).toBeInTheDocument();
  });

  it('reveals the secret and enables Done once Reveal is clicked', async () => {
    render(SecretRevealDialog, { ...props, onClose: vi.fn() });

    await userEvent.click(revealButton());

    expect(doneButton()).toBeEnabled();
    expect(screen.queryByRole('button', { name: /reveal/i })).not.toBeInTheDocument();
  });

  it('calls onClose when Done is clicked, only reachable after revealing', async () => {
    const onClose = vi.fn();
    render(SecretRevealDialog, { ...props, onClose });

    await userEvent.click(revealButton());
    await userEvent.click(doneButton());

    expect(onClose).toHaveBeenCalled();
  });

  it('resets to the hidden phase when closed and reopened, rather than staying revealed', async () => {
    const { rerender } = render(SecretRevealDialog, { ...props, onClose: vi.fn() });

    await userEvent.click(revealButton());
    expect(doneButton()).toBeEnabled();

    await rerender({ open: false });
    await rerender({ open: true });

    expect(doneButton()).toBeDisabled();
    expect(revealButton()).toBeInTheDocument();
  });

  it('shows the second step, dimmed, only revealed once the secret is', async () => {
    render(SecretRevealDialog, {
      ...props,
      onClose: vi.fn(),
      secondStep: { title: 'Start the worker', content: textSnippet('docker run ...') },
    });

    expect(screen.getByText('Start the worker')).toBeInTheDocument();
    expect(screen.queryByText('docker run ...')).not.toBeInTheDocument();

    await userEvent.click(revealButton());

    expect(screen.getByText('docker run ...')).toBeInTheDocument();
  });

  it('shows a revealedNote instead, when there is no secondStep', async () => {
    render(SecretRevealDialog, {
      ...props,
      onClose: vi.fn(),
      revealedNote: 'Keep it somewhere safe.',
    });

    expect(screen.queryByText('Keep it somewhere safe.')).not.toBeInTheDocument();

    await userEvent.click(revealButton());

    expect(screen.getByText('Keep it somewhere safe.')).toBeInTheDocument();
  });

  it('adds no scroll under its footer: its card has no padding', () => {
    render(SecretRevealDialog, props);

    const { className } = screen.getByRole('dialog');
    expect(className).toContain('[&_[data-slot=dialog-footer]]:bottom-0');
    expect(className).toContain('[&_[data-slot=dialog-footer]]:mb-0');
    expect(className).toContain('[&_[data-slot=dialog-footer]]:pb-4');
    expect(className).not.toContain('[&_[data-slot=dialog-footer]]:-mb-6');
    expect(className).not.toContain('[&_[data-slot=dialog-footer]]:pb-6');
    expect(className).not.toContain('[&_[data-slot=dialog-footer]]:bottom-[-1.5rem]');
  });

  it('keeps 20 px on each side of its header, which has no close button beside it', () => {
    render(SecretRevealDialog, props);

    const header = screen.getByRole('dialog').querySelector('[data-slot=dialog-header]');
    const classes = header?.className.split(' ') ?? [];
    expect(classes).toEqual(expect.arrayContaining(['p-5', 'sm:pl-5']));
    expect(classes.filter(name => /^(sm:)?p[xlr]-/.test(name))).toEqual(['sm:pl-5']);
  });

  it('shows the default footer note, or a custom one', () => {
    render(SecretRevealDialog, {
      ...props,
      onClose: vi.fn(),
      footerNote: 'This secret only works for 24h.',
    });

    expect(screen.getByText('This secret only works for 24h.')).toBeInTheDocument();
  });

  it('puts its note in the note of the shared footer: above a full-width Done on a phone', () => {
    render(SecretRevealDialog, props);

    const footer = screen.getByRole('dialog').querySelector('[data-slot=dialog-footer]');
    const note = footer?.querySelector('[data-slot=dialog-footer-note]');
    expect(note).toHaveTextContent("You won't see this secret again.");
    expect(footer).toContainElement(doneButton());
  });
});
