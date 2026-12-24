// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Reads the French catalogs of scylla-base as text. In French, "pipeline" is feminine, the library
 * of fragments is the "bibliothèque", a workspace is an "espace de travail", and the "one" form of
 * a count covers 0 and 1. A count that the English message does not put in the plural gets a plural
 * in the French text. "job" and "Scripting" are names of the product: they stay in English. A slot
 * of a runner is a "créneau".
 * A colon, a semicolon, a question mark and an exclamation mark have a no-break space before them,
 * and « » have one inside, so that a sign never starts a line.
 */

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WORKSPACE = join(SRC, '..', '..', '..');

interface Entry {
  catalog: string;
  context: string | null;
  id: string;
  text: string;
}

const ENTRY = /(?:^msgctxt "(.*)"\n)?^msgid "(.*)"\nmsgstr "(.*)"$/gm;

const entries: Entry[] = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .map(path => path.replaceAll('\\', '/'))
  .filter(path => path.endsWith('/locales/fr/messages.po'))
  .flatMap(catalog =>
    [...readFileSync(join(SRC, catalog), 'utf8').matchAll(ENTRY)]
      .filter(([, , id]) => id !== '')
      .map(([, context, id, text]) => ({ catalog, context: context ?? null, id, text })),
  );

/** The two languages of each package: a rule on a character is the same for all. */
const catalogs = ['packages', 'extensions'].flatMap(dir =>
  readdirSync(join(WORKSPACE, dir), { recursive: true, encoding: 'utf8' })
    .map(path => `${dir}/${path.replaceAll('\\', '/')}`)
    .filter(path => /\/locales\/\w+\/messages\.po$/.test(path) && !path.includes('node_modules')),
);
const linesWith = (pattern: RegExp): string[] =>
  catalogs.flatMap(catalog =>
    readFileSync(join(WORKSPACE, catalog), 'utf8')
      .split('\n')
      .filter(line => /^(?:msgid|msgstr)? ?"/.test(line) && pattern.test(line))
      .map(line => `${catalog}: ${line}`),
  );

const textOf = (id: string, context: string | null = null): string => {
  const found = entries.filter(entry => entry.id === id && entry.context === context);
  expect(found, id).toHaveLength(1);
  return found[0].text;
};

/** The texts of a message that several catalogs translate, once each. */
const textsOf = (id: string, context: string | null = null): string[] => [
  ...new Set(
    entries.filter(entry => entry.id === id && entry.context === context).map(entry => entry.text),
  ),
];

/** The labels of a status that a sentence quotes: the reader sees the French label. */
const QUOTED_LABELS = ['Invalid pipeline file'];

/** The text outside the `{name, plural, …}` and `{name, select, …}` parts. */
const outsideChoices = (text: string): string => {
  let out = '';
  for (let at = 0; at < text.length; at++) {
    if (!/^\{\w+, (?:plural|select|selectordinal),/.test(text.slice(at))) {
      out += text[at];
      continue;
    }
    for (let depth = 0; at < text.length; at++) {
      if (text[at] === '{') depth++;
      if (text[at] === '}' && --depth === 0) break;
    }
  }
  return out;
};

/** A pattern that starts and ends on whole words, accented letters included. */
const words = (source: string): RegExp => new RegExp(`(?<!\\p{L})(?:${source})(?!\\p{L})`, 'iu');

const MASCULINE_PIPELINE = [
  words(
    String.raw`(?:un|le|du|au|ce|cet|aucun|nouveau|premier|dernier|quels)\s+(?:\S+\s+)?pipelines?`,
  ),
  words(String.raw`son\s+premi\S*\s+pipeline`),
  words(String.raw`pipelines?\s+(?:les\s+plus\s+)?(?:lents|trouvé|prêt|archivés|masqués)`),
  words(String.raw`pipelines?\s+\S+\s+:\s+ils?`),
];

/** The messages whose "it" is the pipeline. */
const PIPELINE_PRONOUNS = [
  'Run it',
  'Run it when it matters',
  'Run it on a schedule or from a webhook.',
  'Draw it in Blueprint or write it in Scripting. The template works as is: click “Create”.',
  'It runs on a runner. Run it and follow its job next.',
];

/** A word after a count that does not take the plural. */
const INVARIABLE = new Set(['fois', 'dans', 'depuis', 'sans', 'sous', 'vers', 'plus']);

describe('the French catalogs', () => {
  it('reads the catalogs', () => {
    expect(entries.length).toBeGreaterThan(1000);
  });

  it('uses the feminine for a pipeline', () => {
    const masculine = entries
      .filter(entry => MASCULINE_PIPELINE.some(pattern => pattern.test(entry.text)))
      .map(entry => `${entry.catalog}: ${entry.text}`);

    expect(masculine).toEqual([]);
  });

  it('calls the library of fragments the bibliothèque', () => {
    const librairie = entries
      .filter(entry => /\blibrairie\b/i.test(entry.text))
      .map(entry => entry.text);

    expect(librairie).toEqual([]);
  });

  it.each(PIPELINE_PRONOUNS)('refers to the pipeline with a feminine pronoun: %s', id => {
    expect(textOf(id)).not.toMatch(/-le\b|\bIl\b|\bil\b/);
  });

  it('refers to a runner with a masculine pronoun', () => {
    expect(
      textOf('It was deleted, or you cannot see it. Choose another runner in Data.', 'runner widget'),
    ).toBe(
      'Il a été supprimé, ou vous ne pouvez pas le voir. Choisissez un autre runner dans Données.',
    );
  });

  it('calls a job a job, and the Scripting editor Scripting', () => {
    const translated = entries
      .filter(entry => words(String.raw`travaux|écriture\s+de\s+scripts`).test(entry.text))
      .map(entry => `${entry.catalog}: ${entry.text}`);

    expect(translated).toEqual([]);
    expect(textOf('Scripting')).toBe('Scripting');
    expect(textOf('View Jobs')).toBe('Voir les jobs');
  });

  it('agrees the words of a legend of jobs, and the outcome of one job', () => {
    expect(
      ['passed', 'failed', 'cancelled'].map(id => textsOf(id)),
    ).toEqual([['réussis'], ['échoués'], ['annulés']]);
    expect(
      ['Completed', 'Failed', 'Cancelled', 'Orphaned'].map(id => textOf(id, 'legend')),
    ).toEqual(['Terminés', 'Échoués', 'Annulés', 'Orphelins']);
    expect(
      ['completed', 'failed', 'cancelled', 'orphaned'].map(id => textOf(id, 'one job')),
    ).toEqual(['terminé', 'échoué', 'annulé', 'orphelin']);
  });

  it('calls a slot of a runner a créneau', () => {
    const slots = entries
      .filter(entry => words('slots?').test(entry.text.replaceAll(/\{\w+\}/g, '')))
      .map(entry => `${entry.catalog}: ${entry.text}`);

    expect(slots).toEqual([]);
    expect(textOf('slots busy', 'capacity')).toBe('créneaux occupés');
  });

  it('calls a workspace an espace de travail, in each package', () => {
    const french = catalogs
      .filter(catalog => catalog.includes('/fr/'))
      .flatMap(catalog =>
        [...readFileSync(join(WORKSPACE, catalog), 'utf8').matchAll(/^msgstr "(.*)"$/gm)]
          .map(([, text]) => text)
          // Not a placeholder (`{workspace}`), nor a path (`/workspace`).
          .filter(text => /(?<![{/\w])workspaces?\b/i.test(text))
          .map(text => `${catalog}: ${text}`),
      );

    expect(french).toEqual([]);
  });

  it('puts a no-break space before each of ; ? ! and inside « »', () => {
    const french = linesWith(/« | »| [;?!](?=[\s"}])/).filter(
      line => line.includes('/locales/fr/') && line.includes(': msgstr'),
    );
    expect(french).toEqual([]);
  });

  it('puts a no-break space before a colon', () => {
    const breakable = entries
      .filter(entry => / :(?=\s|$)/.test(entry.text))
      .map(entry => `${entry.catalog}: ${entry.text}`);

    expect(breakable).toEqual([]);
    expect(textOf('ID: {id}')).toBe('ID\u00a0: {id}');
  });

  it('writes a running action and a placeholder with "…", never with three dots', () => {
    expect(linesWith(/\.\.\./)).toEqual([]);
  });

  it('uses straight apostrophes in each catalog', () => {
    expect(catalogs.length).toBeGreaterThan(20);
    expect(linesWith(/[’‘]/)).toEqual([]);
  });

  it('heads a column of dates with the date, not with a past participle', () => {
    expect(textsOf('Added')).toEqual(["Date d'ajout"]);
  });

  it('puts a count before a plural word in a plural', () => {
    const unagreed = entries
      .filter(entry =>
        [...outsideChoices(entry.text).matchAll(/\{(?:count|\w+Count)\} (\p{L}+[sx])\b/gu)].some(
          ([, word]) => !INVARIABLE.has(word),
        ),
      )
      .map(entry => `${entry.catalog}: ${entry.text}`);

    expect(unagreed).toEqual([]);
  });

  it.each(QUOTED_LABELS)('quotes the status "%s" by its French label', label => {
    const [french] = textsOf(label);
    const quotes = entries.filter(({ id }) => id.includes(`"${label}`));
    expect(quotes.length).toBeGreaterThan(0);

    for (const { text } of quotes) expect(text).toContain(`«\u00a0${french}\u00a0»`);
  });
});
