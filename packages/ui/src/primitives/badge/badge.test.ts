import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render, textSnippet } from '@test/render.ts';
import { cn } from '../../utils/index.ts';
import { BADGE_TINTS, badgeVariants, type BadgeTone } from './badge-variants.ts';
import Badge from './badge.svelte';

const TONES = Object.keys(BADGE_TINTS) as BadgeTone[];
const badge = (props: Record<string, unknown> = {}) => {
  const { container } = render(Badge, { children: textSnippet('Passed'), ...props });
  expect(screen.getAllByText('Passed').length).toBeGreaterThan(0);
  return container.querySelector('[data-slot="badge"]');
};

describe('Badge', () => {
  it.each(TONES)('gives the tint "%s" its fill, an icon with a color and a neutral text', tone => {
    const classes = badgeVariants({ variant: 'tint', tone }).split(' ');

    expect(classes).toContain(BADGE_TINTS[tone]);
    expect(classes.filter(name => name.startsWith('bg-'))).toHaveLength(1);
    expect(classes.filter(name => name.startsWith('[&>svg]:text-'))).toHaveLength(1);
    expect(classes).toContain('text-foreground');
  });

  it('has one fill for each tone', () => {
    expect(new Set(Object.values(BADGE_TINTS)).size).toBe(TONES.length);
  });

  it('reads the tone in the tint variant only', () => {
    expect(badge({ variant: 'outline', tone: 'failed' })).not.toHaveClass(BADGE_TINTS.failed);
  });

  it('is muted when a tint has no tone', () => {
    expect(badge({ variant: 'tint' })).toHaveClass(BADGE_TINTS.muted);
  });

  it('is 18 px high by default, 22 px in "md", and a number alone is a circle', () => {
    expect(badge()).toHaveClass('h-4.5');
    expect(badge({ size: 'md' })).toHaveClass('h-5.5');
    expect(badge({ size: 'count' })).toHaveClass('h-4.5', 'min-w-4.5');
  });

  it('lets a class of the caller win', () => {
    expect(cn(badgeVariants({ size: 'md' }), 'px-1')).not.toContain('px-2.5');
    expect(badge({ class: 'shrink' })).not.toHaveClass('shrink-0');
  });
});
