import { createSearchParams } from '@platform/context';
import { highlightAction } from '@base/features/onboarding/presentation/highlight-target.ts';
import {
  kindFilterOf,
  releaseNotesView,
  searchSummary,
  versionAnchor,
  type KindFilter,
} from '@base/features/onboarding/presentation/presenters/release-notes.presenter.ts';
import {
  RELEASE_NOTES,
  type ReleaseHighlight,
} from '@base/features/onboarding/presentation/release-notes.ts';

/** The pause after the last typed letter, before the URL follows the search. */
export const SEARCH_DELAY_MS = 250;

/** The longest hold of the index after a jump, for a browser with no `scrollend`. */
export const JUMP_HOLD_MS = 1000;

const hasLink = (highlight: ReleaseHighlight): boolean =>
  !!highlight.cta && highlightAction(highlight.cta.target) !== null;

/**
 * The state of the release notes page. The search (`?q=`) and the kind of change (`?type=`) are
 * in the URL: a copied link or a reload opens the same view. The page reads them when it opens,
 * then keeps them: a link from outside the page has neither (`arrive`). `version` is the version
 * of a link (`/help/changelog/0.7.3`): the index marks it until the page scrolls.
 */
export const createReleaseNotesPage = (version: string | undefined) => {
  const params = createSearchParams(['q', 'type'] as const);

  // The field shows each letter at once; the URL follows after a pause.
  let text = $state(params.values.q);
  let timer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(timer));

  let kind = $state(kindFilterOf(params.values.type));
  const view = $derived(releaseNotesView(RELEASE_NOTES, { kind, query: text, hasLink }));
  const shown = $derived(view.versions.filter(item => item.results > 0));
  const searching = $derived(view.words.length > 0);
  const summary = $derived(searching ? searchSummary(view.versions) : null);

  /** The anchor of the section that the reader is in, from the scroll. */
  let followed = $state(version ? versionAnchor(version) : '');

  // A jump scrolls past the versions in between: the index stays on the target until the scroll
  // ends, and does not walk through them.
  let release: (() => void) | undefined;
  $effect(() => () => release?.());
  // At the top of the page, or in a version that the search hides: the first version that shows.
  const active = $derived(
    shown.find(item => versionAnchor(item.note.version) === followed)?.note.version ??
      shown[0]?.note.version ??
      null,
  );

  const writeSearch = (next: string) => {
    clearTimeout(timer);
    timer = setTimeout(() => params.write({ q: next }), SEARCH_DELAY_MS);
  };

  return {
    get text() {
      return text;
    },
    get kind() {
      return kind;
    },
    get view() {
      return view;
    },
    /** The versions with a card or a line that shows. */
    get shown() {
      return shown;
    },
    get searching() {
      return searching;
    },
    get summary() {
      return summary;
    },
    get active() {
      return active;
    },
    hasLink,
    search(next: string) {
      text = next;
      writeSearch(next);
    },
    clearSearch() {
      clearTimeout(timer);
      text = '';
      params.write({ q: '' });
    },
    filter(next: KindFilter) {
      kind = next;
      params.write({ type: next === 'all' ? '' : next });
    },
    /**
     * A link from outside the page: the command bar, the What's new dialog, Back and Forward. Its
     * address has no search and no kind: the page keeps them, and writes them back. When they hide
     * the version of the link, they go, so that the version shows.
     */
    arrive(next: string | undefined) {
      if (view.versions.some(item => item.note.version === next && item.results === 0)) {
        text = '';
        kind = 'all';
      }
      clearTimeout(timer);
      params.write({ q: text, type: kind === 'all' ? '' : kind });
    },
    /** The section that the scroll reached, or `''` at the top of the page. */
    follow(anchor: string) {
      if (!release) followed = anchor;
    },
    /** A jump to a section: the index marks it at once, and keeps it until the scroll ends. */
    hold(anchor: string) {
      release?.();
      followed = anchor;
      const done = () => {
        clearTimeout(limit);
        document.removeEventListener('scrollend', done, true);
        release = undefined;
      };
      const limit = setTimeout(done, JUMP_HOLD_MS);
      // `scrollend` does not bubble: the capture sees the end of the scroll of any container.
      document.addEventListener('scrollend', done, true);
      release = done;
    },
  };
};

export type ReleaseNotesPage = ReturnType<typeof createReleaseNotesPage>;
