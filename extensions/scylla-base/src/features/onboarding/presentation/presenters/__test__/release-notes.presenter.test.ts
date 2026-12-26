import { describe, expect, it } from 'vitest';
import { t } from '@scylla/ui/i18n';
import { RELEASE_NOTES, type ReleaseHighlight } from '../../release-notes.ts';
import {
  isWideCard,
  kindFilterOf,
  releaseDate,
  releaseNotesView,
  searchSummary,
  versionLabel,
} from '../release-notes.presenter.ts';

const withLink = (_highlight: ReleaseHighlight) => true;
const noLink = (_highlight: ReleaseHighlight) => false;

const view = (kind: string, query = '', hasLink = withLink) =>
  releaseNotesView(RELEASE_NOTES, { kind: kindFilterOf(kind), query, hasLink });

describe('the release notes', () => {
  it('list the versions from the newest, each with its day', () => {
    expect(RELEASE_NOTES.map(note => note.version)).toEqual([
      '0.8.7',
      '0.8.6',
      '0.8.5',
      '0.8.4',
      '0.8.3',
      '0.8.2',
      '0.8.1',
      '0.8.0',
      '0.7.7',
      '0.7.6',
      '0.7.5',
      '0.7.4',
      '0.7.3',
      '0.7.2',
      '0.7.1',
      '0.7.0',
    ]);
    const dates = RELEASE_NOTES.map(note => note.date);
    expect([...dates].sort().reverse()).toEqual(dates);
    expect(RELEASE_NOTES.filter(note => note.major).map(note => note.version)).toEqual([
      '0.8.0',
      '0.7.0',
    ]);
  });

  it('give each highlight its own id: the key of its seen flag', () => {
    const ids = RELEASE_NOTES.flatMap(note => note.highlights.map(highlight => highlight.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('count the lines of each kind for the filter', () => {
    expect(view('all').counts).toEqual({ all: 146, added: 51, changed: 53, fixed: 42 });
  });
});

describe('releaseNotesView', () => {
  it('shows every card and every line with no filter', () => {
    const { versions } = view('all');

    expect(versions.every(item => item.shown === item.total)).toBe(true);
    expect(versions.reduce((sum, item) => sum + item.highlights.length, 0)).toBe(51);
  });

  it('keeps only the lines of a kind, and no card', () => {
    const { versions, counts } = view('fixed');

    expect(versions.flatMap(item => item.highlights)).toEqual([]);
    const lines = versions.flatMap(item => item.groups.flatMap(group => group.changes));
    expect(lines).toHaveLength(42);
    expect(lines.every(change => change.kind === 'fixed')).toBe(true);
    expect(counts.all).toBe(146);
  });

  it('keeps the cards and the lines that hold each word of the search', () => {
    const result = view('all', 'Cron');
    const texts = result.versions.flatMap(item => [
      ...item.highlights.map(highlight => `${t(highlight.title)} ${t(highlight.description)}`),
      ...item.groups.flatMap(group => group.changes.map(change => t(change.text))),
    ]);

    expect(result.words).toEqual(['cron']);
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.every(text => text.toLowerCase().includes('cron'))).toBe(true);
    expect(result.counts.all).toBeLessThan(54);
    expect(result.versions.some(item => item.results === 0)).toBe(true);
  });

  it('shows a whole version whose title or summary holds the words, and no card or line', () => {
    const { versions, allResults } = view('all', 'know why');
    const labels = versions.find(item => item.note.version === '0.7.1')!;

    expect(labels.highlights).toHaveLength(labels.note.highlights.length);
    expect(labels.shown).toBe(labels.total);
    expect(allResults).toBe(versions.reduce((sum, item) => sum + item.results, 0));
  });

  it('counts the results of all the kinds under a filter of a kind', () => {
    const fixed = view('fixed', 'cron');

    expect(fixed.allResults).toBe(view('all', 'cron').allResults);
    expect(fixed.allResults).toBeGreaterThan(fixed.counts.fixed);
  });

  it('searches the text of a link only when the user sees the link', () => {
    const inbox = (hasLink: (highlight: ReleaseHighlight) => boolean) =>
      view('all', 'inbox', hasLink)
        .versions.find(item => item.note.version === '0.7.5')
        ?.highlights.map(highlight => highlight.id);

    expect(inbox(withLink)).toContain('pending-job-limit');
    expect(inbox(noLink)).not.toContain('pending-job-limit');
  });

  it('sums the results of a search for the line above them', () => {
    const { versions } = view('all', 'cron');
    const summary = searchSummary(versions);

    expect(summary.total).toBe(summary.highlights + summary.changes);
    expect(summary.versions).toBe(versions.filter(item => item.results > 0).length);
  });
});

describe('the parts of the page', () => {
  it('reads an unknown type of the URL as all the changes', () => {
    expect(kindFilterOf('fixed')).toBe('fixed');
    expect(kindFilterOf('everything')).toBe('all');
  });

  it('gives the full row to the first of an odd number of cards', () => {
    expect([0, 1, 2].map(index => isWideCard(index, 3))).toEqual([true, false, false]);
    expect([0, 1].map(index => isWideCard(index, 2))).toEqual([false, false]);
  });

  it('writes the day of a release in the language of the interface', () => {
    expect(releaseDate('2026-12-02', 'long')).toBe('December 2, 2026');
    expect(releaseDate('2026-11-30', 'short')).toBe('Nov 30');
  });

  it('names a version in the list of a phone by its day, or its results', () => {
    const [latest, previous] = view('all').versions;

    expect(versionLabel(latest, { latest: true, searching: false })).toBe('0.8.7 · Latest');
    expect(versionLabel(previous, { latest: false, searching: false })).toBe('0.8.6 · Dec 25');
    const searched = view('all', 'avatar').versions.find(item => item.results === 0)!;
    expect(versionLabel(searched, { latest: false, searching: true })).toMatch(/ · –$/);
  });
});
