import { beforeEach, describe, expect, it } from 'vitest';
import { RELEASE_NOTES } from '@base/features/onboarding';
import { render, getByHint, queryByHint } from '@test/render.ts';
import { highlightIdForNav, markSeen } from '../../whats-new.state.svelte.ts';
import NewBadge from '../NewBadge.svelte';

/** A link of the sidebar that a release note announces. */
const url = RELEASE_NOTES.flatMap(note => note.highlights).find(
  highlight => highlight.navUrl && highlightIdForNav(highlight.navUrl),
)!.navUrl!;

beforeEach(() => localStorage.clear());

describe('NewBadge', () => {
  it('keeps its word when only the dot has room: in the text and in the tooltip', () => {
    render(NewBadge, { url });

    const mark = document.querySelector('[data-slot="new-badge"]')!;
    expect(mark).toHaveTextContent('New');
    // The name of the page takes its room first. The pill wraps, and the clip hides it.
    expect(mark).toHaveClass('min-w-2', 'shrink-[99999]', 'flex-wrap', 'overflow-y-clip');
    expect(mark.firstElementChild).toBe(getByHint('New'));
    expect(mark.firstElementChild).toHaveClass('size-2', 'rounded-full');
  });

  it('goes when the person saw the page', () => {
    markSeen(highlightIdForNav(url)!);
    render(NewBadge, { url });

    expect(queryByHint('New')).not.toBeInTheDocument();
  });
});
