import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render, textSnippet } from '@test/render.ts';
import PageFrame from './PageFrame.svelte';

const children = textSnippet('content');
const frame = () => screen.getByText('content').closest('[data-slot="page-frame"]');

describe('PageFrame', () => {
  it('scrolls with the shell, with room under its last part', () => {
    render(PageFrame, { children });

    expect(frame()).toHaveClass('min-h-full', 'shrink-0', 'gap-6', 'pb-20');
    expect(frame()).not.toHaveClass('max-w-4xl');
  });

  it('is one centered column for a form or one entity', () => {
    render(PageFrame, { children, width: 'column' });

    expect(frame()).toHaveClass('mx-auto', 'max-w-4xl', 'pb-20');
  });

  it('fills the view for a page with its own scroll area', () => {
    render(PageFrame, { children, fill: true });

    expect(frame()).toHaveClass('h-full', 'min-h-0');
    expect(frame()).not.toHaveClass('pb-20');
  });

  it('gives the height of its pagination to the parts that float over the page', () => {
    render(PageFrame, { children, fill: true });

    expect(frame()).toHaveClass(
      'has-data-[slot=pagination-slot]:[--page-footer:3.25rem]',
      'has-data-[part=feature-header-selection-bar]:[--page-float:5rem]',
    );
  });

  it('keeps the attributes that the guided tour reads', () => {
    render(PageFrame, { children, 'data-tour': 'runners' } as never);

    expect(frame()).toHaveAttribute('data-tour', 'runners');
  });
});
