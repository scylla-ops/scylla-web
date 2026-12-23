// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

/**
 * Reads the markup of each component. The `message` of an error is technical text ("Failed to
 * fetch"), in no language of the app: an `ErrorState` shows the text of `loadFailureOf` or of
 * `errorTextOf` (`@shared/presentation/presenters/load-failure.presenter.ts`).
 * It does not see a raw text that goes through a variable of the script.
 */

const SOURCE = join(dirname(fileURLToPath(import.meta.url)), '../..');
const RAW_TEXT = /\b(?:message|title)=\{[^}]*\berror\b[^}]*\.message\b/i;

const components = readdirSync(SOURCE, { recursive: true, encoding: 'utf8' })
  .filter(path => path.endsWith('.svelte'))
  .map(path => path.replaceAll('\\', '/'));

describe('the text of an error state', () => {
  it('is never the raw text of the error', () => {
    expect(components.length).toBeGreaterThan(100);
    expect(
      components.filter(path => RAW_TEXT.test(readFileSync(join(SOURCE, path), 'utf8'))),
    ).toEqual([]);
  });
});
