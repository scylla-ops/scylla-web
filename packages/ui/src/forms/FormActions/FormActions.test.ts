import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render } from '@test/render.ts';
import Fixture from './FormActions.fixture.svelte';

const row = () => document.querySelector<HTMLElement>('[data-slot="form-actions"]');
const dock = () => document.querySelector<HTMLElement>('[data-slot="form-actions-dock"]');

describe('FormActions', () => {
  it('puts the main action last, and on top of the stack of a phone', () => {
    render(Fixture);

    expect(screen.getAllByRole('button').map(button => button.textContent?.trim())).toEqual([
      'Cancel',
      'Save',
    ]);
    expect(row()).toHaveClass('flex-col-reverse', 'sm:flex-row', 'sm:justify-end');
    expect(dock()).toBeNull();
  });

  it('stays in view in a long form, on a page color that goes to the bottom of the scroll area', () => {
    render(Fixture, { sticky: true });

    expect(dock()).toHaveClass(
      'sticky',
      'bg-background',
      // The bottom padding of `ShellFrame`, or its band: the box goes through it.
      'bottom-[calc(-1*max(0.5rem,var(--shell-bottom-inset,0px)))]',
      'md:bottom-[calc(-1*max(2rem,var(--shell-bottom-inset,0px)))]',
    );
    expect(dock()).toContainElement(row());
  });

  it('puts the two buttons side by side on a phone when it stays in view', () => {
    render(Fixture, { sticky: true });

    expect(row()).not.toHaveClass('flex-col-reverse');
    expect(row()).toHaveClass('max-sm:[&_:is(a,button)]:flex-1', 'max-sm:[&_:is(a,button)]:h-11');
  });

  it('gives its height to the form, for the scroll margin of the fields', () => {
    const height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(74);

    render(Fixture, { sticky: true });

    const form = dock()?.parentElement;
    expect(form?.style.getPropertyValue('--form-actions-height')).toBe('74px');
    height.mockRestore();
  });
});
