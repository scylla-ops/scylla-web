import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render, textSnippet } from '@test/render.ts';
import Button from './button.svelte';

/**
 * The primitives are vendored and excluded from coverage, so this is not about
 * hitting lines. It pins the two things the port could silently get wrong: the
 * app-owned attributes the rest of the suite queries by, and the `href` arm that
 * replaces `asChild` of shadcn/ui.
 */
describe('Button', () => {
  it('is found by its accessible role and name', () => {
    render(Button, { children: textSnippet('Save') });

    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('carries the data attributes the suite queries by', () => {
    render(Button, { variant: 'destructive', size: 'sm', children: textSnippet('Delete') });

    const button = screen.getByRole('button', { name: 'Delete' });
    expect(button).toHaveAttribute('data-slot', 'button');
    expect(button).toHaveAttribute('data-variant', 'destructive');
    expect(button).toHaveAttribute('data-size', 'sm');
  });

  it('defaults to the default variant and size, as shadcn/ui does', () => {
    render(Button, { children: textSnippet('Go') });

    const button = screen.getByRole('button', { name: 'Go' });
    expect(button).toHaveAttribute('data-variant', 'default');
    expect(button).toHaveAttribute('data-size', 'default');
  });

  it('renders a real anchor when given an href, not a button', () => {
    render(Button, { href: '/pipelines', children: textSnippet('Pipelines') });

    const link = screen.getByRole('link', { name: 'Pipelines' });
    expect(link).toHaveAttribute('href', '/pipelines');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('fires its click handler', async () => {
    let clicked = 0;
    render(Button, { onclick: () => (clicked += 1), children: textSnippet('Run') });

    await userEvent.click(screen.getByRole('button', { name: 'Run' }));

    expect(clicked).toBe(1);
  });

  it('does not fire when disabled', async () => {
    let clicked = 0;
    render(Button, { disabled: true, onclick: () => (clicked += 1), children: textSnippet('Run') });

    await userEvent.click(screen.getByRole('button', { name: 'Run' }));

    expect(clicked).toBe(0);
  });

  it('keeps the focus while it is pending, and a click then does nothing', async () => {
    const onclick = vi.fn();
    const children = textSnippet('Save');
    const { rerender } = render(Button, { onclick, children });
    const button = screen.getByRole('button', { name: 'Save' });
    button.focus();

    await rerender({ onclick, children, pending: true });

    // A browser takes the focus off a `disabled` button: a pending one must not be disabled.
    expect(button).toBeEnabled();
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(button);
    await userEvent.keyboard('{Enter}');
    expect(onclick).not.toHaveBeenCalled();

    await rerender({ onclick, children, pending: false });
    expect(button).not.toHaveAttribute('aria-disabled');
    await userEvent.click(button);
    expect(onclick).toHaveBeenCalledOnce();
  });

  it('does not send its form while it is pending, also with Enter in a field', async () => {
    const form = document.createElement('form');
    const field = document.createElement('input');
    const onSubmit = vi.fn((event: Event) => event.preventDefault());
    form.addEventListener('submit', onSubmit);
    form.append(field);
    document.body.append(form);
    const props = { type: 'submit', children: textSnippet('Save') } as const;
    const { rerender } = render(Button, { props, target: form });

    await rerender({ ...props, pending: true });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await userEvent.type(field, 'a{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();

    await rerender({ ...props, pending: false });
    await userEvent.type(field, '{Enter}');
    expect(onSubmit).toHaveBeenCalledOnce();
    form.remove();
  });
});
