import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render } from '@test/render.ts';
import TimeAxis from './TimeAxis.svelte';

describe('TimeAxis', () => {
  it('centers each hour on its place, and keeps the first and the last one inside', () => {
    const marks = ['now', '06:00', '12:00', '18:00', '24:00'].map((label, index) => ({
      label,
      at: index * 25,
    }));
    render(TimeAxis, { marks });

    marks.forEach(({ label, at }) => expect(screen.getByText(label).style.left).toBe(`${at}%`));
    expect(screen.getByText('06:00')).toHaveClass('-translate-x-1/2');
    expect(screen.getByText('now').className).not.toContain('translate');
    expect(screen.getByText('24:00')).toHaveClass('-translate-x-full');
  });
});
