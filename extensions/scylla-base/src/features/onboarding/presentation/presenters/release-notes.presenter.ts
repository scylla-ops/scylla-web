import type { MessageDescriptor } from '@lingui/core';
import { intlLocale, t } from '@scylla/ui/i18n';
import type { BadgeVariant } from '@scylla/ui/primitives';
import {
  matchesWords,
  searchWords,
} from '@shared/presentation/presenters/search-marks.presenter.ts';
import { NO_VALUE } from '@shared/utils/date-utils.ts';
import type { ChangeKind, ReleaseChange, ReleaseHighlight, ReleaseNote } from '../release-notes.ts';
import { releaseNotesMessages as m } from '../messages/release-notes.messages.ts';

export type KindFilter = 'all' | ChangeKind;

export const KIND_FILTERS: readonly KindFilter[] = ['all', 'added', 'changed', 'fixed'];

/** The value of `?type=` in the URL: an unknown value shows all the changes. */
export const kindFilterOf = (value: string): KindFilter =>
  KIND_FILTERS.find(kind => kind === value) ?? 'all';

/** The badge of a line: "New", "Improved" or "Fixed". */
export const CHANGE_BADGES: Readonly<
  Record<ChangeKind, { variant: BadgeVariant; label: MessageDescriptor }>
> = {
  added: { variant: 'default', label: m.addedBadge },
  changed: { variant: 'secondary', label: m.changedBadge },
  fixed: { variant: 'outline', label: m.fixedBadge },
};

/** The label of each segment of the filter. */
export const KIND_LABELS: Readonly<Record<KindFilter, MessageDescriptor>> = {
  all: m.all,
  added: m.added,
  changed: m.changed,
  fixed: m.fixed,
};

/** The id of the section of a version, and the fragment of its link. */
export const versionAnchor = (version: string): string => `v${version}`;

/** The day of a release, in the language of the interface: `2 December 2026`, or `Dec 2`. */
export const releaseDate = (date: string, style: 'long' | 'short'): string =>
  new Intl.DateTimeFormat(intlLocale(), {
    day: 'numeric',
    month: style,
    year: style === 'long' ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));

export interface ChangeGroupView {
  area: MessageDescriptor;
  changes: readonly ReleaseChange[];
}

export interface VersionView {
  note: ReleaseNote;
  /** The cards that show: with a filter of a kind, none. */
  highlights: readonly ReleaseHighlight[];
  /** The groups that keep a line. */
  groups: readonly ChangeGroupView[];
  /** All the lines of the version. */
  total: number;
  /** The lines that show. */
  shown: number;
  /** The cards and the lines that show. A version with none is hidden. */
  results: number;
}

export interface ReleaseNotesView {
  /** Every version, in order: the index lists the hidden ones too. */
  versions: readonly VersionView[];
  /** The lines of each kind that the search keeps, for the counts of the filter. */
  counts: Readonly<Record<KindFilter, number>>;
  /** The words of the search, folded. Empty: no search. */
  words: readonly string[];
  /** The cards and the lines of all the kinds that the search keeps: what "All" would show. */
  allResults: number;
}

export interface ReleaseNotesFilter {
  kind: KindFilter;
  query: string;
  /** The highlight shows its link to this user: the text of the link is searched. */
  hasLink: (highlight: ReleaseHighlight) => boolean;
}

const highlightTexts = (highlight: ReleaseHighlight, hasLink: boolean): string[] => [
  t(highlight.title),
  t(highlight.description),
  ...(hasLink && highlight.cta ? [t(highlight.cta.label)] : []),
];

/**
 * What the page shows for a kind of change and a search. The search keeps the cards and the lines
 * that hold each of its words; a filter of a kind keeps the lines of that kind, and no card: the
 * cards give the story of a version, not a kind of change. A version whose title or summary holds
 * the words, and no card or line, shows whole: its header names what all of it is about.
 */
export const releaseNotesView = (
  notes: readonly ReleaseNote[],
  { kind, query, hasLink }: ReleaseNotesFilter,
): ReleaseNotesView => {
  const words = searchWords(query);
  const counts: Record<KindFilter, number> = { all: 0, added: 0, changed: 0, fixed: 0 };
  let cards = 0;

  const versions = notes.map((note): VersionView => {
    const cardMatches = (highlight: ReleaseHighlight) =>
      matchesWords(words, highlightTexts(highlight, hasLink(highlight)));
    const lineMatches = (change: ReleaseChange) => matchesWords(words, [t(change.text)]);
    const whole =
      words.length > 0 &&
      matchesWords(words, [t(note.title), t(note.summary)]) &&
      !note.highlights.some(cardMatches) &&
      !note.groups.some(group => group.changes.some(lineMatches));

    const found = note.highlights.filter(highlight => whole || cardMatches(highlight));
    cards += found.length;
    const highlights = kind === 'all' ? found : [];
    let total = 0;
    const groups = note.groups.flatMap((group): ChangeGroupView[] => {
      total += group.changes.length;
      const kept = group.changes.filter(change => whole || lineMatches(change));
      for (const change of kept) {
        counts.all += 1;
        counts[change.kind] += 1;
      }
      const changes = kept.filter(change => kind === 'all' || change.kind === kind);
      return changes.length > 0 ? [{ area: group.area, changes }] : [];
    });
    const shown = groups.reduce((sum, group) => sum + group.changes.length, 0);
    return { note, highlights, groups, total, shown, results: highlights.length + shown };
  });

  return { versions, counts, words, allResults: cards + counts.all };
};

/** The numbers of the line above the results of a search. */
export const searchSummary = (versions: readonly VersionView[]) => {
  const found = versions.filter(version => version.results > 0);
  const highlights = found.reduce((sum, version) => sum + version.highlights.length, 0);
  const changes = found.reduce((sum, version) => sum + version.shown, 0);
  return { total: highlights + changes, versions: found.length, highlights, changes };
};

/** An odd number of cards: the first one takes the full row, the others go two by two. */
export const isWideCard = (index: number, count: number): boolean => index === 0 && count % 2 === 1;

/**
 * The name of a version in the list of a narrow screen: `0.7.5 · Latest`, `0.7.4 · Nov 30`, or
 * its results in a search (`—` with none).
 */
export const versionLabel = (
  item: VersionView,
  { latest, searching }: { latest: boolean; searching: boolean },
): string => {
  const { version, date } = item.note;
  const detail = searching
    ? item.results > 0
      ? t(m.versionResults(item.results))
      : NO_VALUE
    : latest
      ? t(m.latest)
      : releaseDate(date, 'short');
  return `${version} · ${detail}`;
};
