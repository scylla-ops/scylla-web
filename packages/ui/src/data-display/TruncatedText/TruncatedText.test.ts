import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render, textSnippet } from '@test/render.ts';
import TruncatedText from './TruncatedText.svelte';

describe('TruncatedText', () => {
  it('gives its own text as the hint, on an element that is valid inside a row button', () => {
    render(TruncatedText, { children: textSnippet('A long line of text') });

    const text = screen.getByText('A long line of text').parentElement;
    expect(text).toHaveAttribute('data-hint', '');
    expect(text).toHaveClass('truncate');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('gives the hint of the caller in place of its text', () => {
    render(TruncatedText, { tooltip: 'Full value', children: textSnippet('short label') });

    expect(screen.getByText('short label').parentElement).toHaveAttribute('data-hint', 'Full value');
  });
});
