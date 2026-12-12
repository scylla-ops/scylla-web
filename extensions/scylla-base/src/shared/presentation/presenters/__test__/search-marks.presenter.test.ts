// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { markParts, matchesWords, searchWords } from '../search-marks.presenter.ts';

describe('searchWords', () => {
  it('folds the case and the accents, and drops the blanks', () => {
    expect(searchWords('  Déploiement   CRON ')).toEqual(['deploiement', 'cron']);
  });

  it('gives no word for a blank search', () => {
    expect(searchWords('   ')).toEqual([]);
  });
});

describe('matchesWords', () => {
  it('needs each word, in one of the texts', () => {
    expect(matchesWords(['cron', 'file'], ['A cron trigger', 'Waits in the file'])).toBe(true);
    expect(matchesWords(['cron', 'runner'], ['A cron trigger', 'Waits in the file'])).toBe(false);
  });

  it('keeps all texts with no word', () => {
    expect(matchesWords([], ['anything'])).toBe(true);
  });
});

describe('markParts', () => {
  it('marks each place of a word, also with an accent in the text', () => {
    expect(
      markParts('Un déclencheur cron, un autre cron', searchWords('declencheur cron')),
    ).toEqual([
      { text: 'Un ', hit: false },
      { text: 'déclencheur', hit: true },
      { text: ' ', hit: false },
      { text: 'cron', hit: true },
      { text: ', un autre ', hit: false },
      { text: 'cron', hit: true },
    ]);
  });

  it('gives the text as one part with no word', () => {
    expect(markParts('Projects', [])).toEqual([{ text: 'Projects', hit: false }]);
  });
});
