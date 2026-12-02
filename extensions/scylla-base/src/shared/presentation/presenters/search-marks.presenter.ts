import { normalizeText } from '@scylla/ui/utils';

/** A piece of a text: `hit` is a word of the search, which the view underlines. */
export interface MarkPart {
  text: string;
  hit: boolean;
}

/** The words of a search, folded: the case and the accents do not count. */
export const searchWords = (query: string): string[] =>
  normalizeText(query).split(/\s+/).filter(Boolean);

/** Each word of the search is in one of the texts. No word: all texts match. */
export const matchesWords = (words: readonly string[], texts: readonly string[]): boolean => {
  if (words.length === 0) return true;
  const folded = normalizeText(texts.join('\n'));
  return words.every(word => folded.includes(word));
};

/**
 * The text cut at each place of a word of the search, for an underline. The places are found in
 * the folded text, then mapped back to the letters of the text: a folded letter can be longer
 * (`œ` gives `oe`).
 */
export const markParts = (text: string, words: readonly string[]): MarkPart[] => {
  if (words.length === 0 || !text) return [{ text, hit: false }];
  const letters = [...text];
  let folded = '';
  const source: number[] = [];
  letters.forEach((letter, index) => {
    const fold = normalizeText(letter);
    folded += fold;
    for (let unit = 0; unit < fold.length; unit++) source.push(index);
  });

  const hits = letters.map(() => false);
  for (const word of words) {
    for (let at = folded.indexOf(word); at !== -1; at = folded.indexOf(word, at + word.length)) {
      for (let unit = at; unit < at + word.length; unit++) hits[source[unit]] = true;
    }
  }

  const parts: MarkPart[] = [];
  letters.forEach((letter, index) => {
    const last = parts[parts.length - 1];
    if (last && last.hit === hits[index]) last.text += letter;
    else parts.push({ text: letter, hit: hits[index] });
  });
  return parts;
};
