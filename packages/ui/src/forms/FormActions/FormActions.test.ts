import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render } from '@test/render.ts';
import Fixture from './FormActions.fixture.svelte';

const row = () => document.querySelector('[data-slot="form-actions"]');

describe('FormActions', () => {
  it('puts the main action last, and on top of the stack of a phone', () => {
    render(Fixture);

    expect(screen.getAllByRole('button').map(button => button.textContent?.trim())).toEqual([
      'Cancel',
      'Save',
    ]);
    expect(row()).toHaveClass('flex-col-reverse', 'sm:flex-row', 'sm:justify-end');
    expect(row()).not.toHaveClass('sm:sticky');
  });

  it('stays in view in a long form, but not on a phone, where the stack would hide the fields', () => {
    render(Fixture, { sticky: true });

    // 64 px from the bottom of the view, less the bottom padding of the frame.
    expect(row()).toHaveClass(
      'sm:sticky',
      'sm:bottom-[calc(4rem-max(0.5rem,var(--shell-bottom-inset,0px)))]',
      'md:bottom-[calc(4rem-max(2rem,var(--shell-bottom-inset,0px)))]',
    );
    expect(row()).not.toHaveClass('sticky');
  });
});
