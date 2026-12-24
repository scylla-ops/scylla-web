// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Reads the source of each page: the frame gives a page its width, its gaps and its space at the
 * end, and the header its title. A page with its own root or its own title moves them.
 */

const EXTENSIONS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');

/** The page only chooses its view: this file, from the folder of the page, has the frame. */
const VIEW_OF_PAGE: Readonly<Record<string, string>> = {
  'Apps.page.svelte': '../components/AppsList/AppsList.svelte',
  'Runners.page.svelte': '../components/RunnersList/RunnersList.svelte',
  'Project.page.svelte': 'ProjectList.svelte',
  'PipelineJobs.page.svelte': '../../../../jobs/presentation/ui/Jobs.page.svelte',
  'TriggerEditor.page.svelte':
    '../components/trigger-form/TriggerEditorView/TriggerEditorView.svelte',
  'InstanceRole.page.svelte': 'RoleDetail.svelte',
  'WorkspaceRole.page.svelte': 'RoleDetail.svelte',
  'NewRole.page.svelte': 'RoleEditor.svelte',
  'NewWorkspaceRole.page.svelte': 'RoleEditor.svelte',
  'PersonalAccount.page.svelte': '../Account/Account.page.svelte',
};

const SIGNED_OUT = 'A page with no shell: its layout is `AuthLayout`.';
const CARD = 'One card or message in the middle of the view, with no content under it.';

const NO_FRAME: Readonly<Record<string, string>> = {
  'ForgotPassword.page.svelte': SIGNED_OUT,
  'Login.page.svelte': SIGNED_OUT,
  'ResetPassword.page.svelte': SIGNED_OUT,
  'SignInError.page.svelte': SIGNED_OUT,
  'SignInLink.page.svelte': SIGNED_OUT,
  'SignUp.page.svelte': SIGNED_OUT,
  'VerifyEmail.page.svelte': SIGNED_OUT,
  'AcceptInvitation.page.svelte': CARD,
  'ChangeEmail.page.svelte': CARD,
  'GitHubCallback.page.svelte': CARD,
  'GitHubManifestCallback.page.svelte': CARD,
  'NotFound.page.svelte': CARD,
  'LegalDocument.page.svelte': 'A public document, with its own column of text.',
};

/** The files with their own `<h1>`, out of `PageHeader`. */
const OWN_TITLE: Readonly<Record<string, string>> = {
  'AuthLayout.svelte': SIGNED_OUT,
  'ChangeEmail.page.svelte': CARD,
  'GitHubCallback.page.svelte': CARD,
  'GitHubInstallChoice.svelte': CARD,
  'GitHubManifestCallback.page.svelte': CARD,
  'LegalDocument.page.svelte': 'A public document, with its own column of text.',
  'RolesNoAccess.svelte': CARD,
};

const files = readdirSync(EXTENSIONS, { recursive: true, encoding: 'utf8' })
  .filter(path => path.endsWith('.svelte') && !path.endsWith('.fixture.svelte'))
  .filter(path => !path.includes('node_modules'))
  .map(path => join(EXTENSIONS, path));
const pages = files.filter(path => path.endsWith('.page.svelte'));

/** A title: the header of the page, or an `h1` for a screen reader only (an editor, a dashboard). */
const TITLE = /<(?:PageHeader|FeatureHeader)\b|<h1\b[^>]*\bsr-only\b/;

const read = (path: string) => readFileSync(path, 'utf8');
const at = (path: string) => relative(EXTENSIONS, path).replaceAll('\\', '/');
const hasFrame = (path: string) => read(path).includes('<PageFrame');
/** The titles on the screen: a page that fills the view can have one for a screen reader only. */
const hasOwnTitle = (path: string) =>
  (read(path).match(/<h1\b[^>]*>/g) ?? []).some(tag => !/class="[^"]*\bsr-only\b/.test(tag));

describe('the frame of the pages', () => {
  it('finds the pages', () => {
    expect(pages.length).toBeGreaterThan(50);
  });

  it('is on each page, or on the view that the page shows', () => {
    const without = pages
      .filter(path => !hasFrame(path) && !(basename(path) in NO_FRAME))
      .filter(path => {
        const view = VIEW_OF_PAGE[basename(path)];
        const file = view && join(dirname(path), view);
        return !file || !existsSync(file) || !hasFrame(file);
      });

    expect(without.map(at)).toEqual([]);
  });

  it('gives the space at the end of a page: no page sets it', () => {
    expect(files.filter(path => /\bpb-20\b/.test(read(path))).map(at)).toEqual([]);
  });

  it('comes with a header that has the title: no page draws its own', () => {
    const own = files.filter(path => hasOwnTitle(path) && !(basename(path) in OWN_TITLE));

    expect(own.map(at)).toEqual([]);
  });

  it('has a title in it: a header, its own part with a header, or a title for a screen reader', () => {
    const titled = new Set(files.filter(path => TITLE.test(read(path))).map(path => basename(path)));
    const without = files
      .filter(path => hasFrame(path) && basename(path) !== 'PageFrame.svelte')
      .filter(path => {
        const parts = [...read(path).matchAll(/<(\w+Header)\b/g)].map(([, part]) => `${part}.svelte`);
        return !titled.has(basename(path)) && !parts.some(part => titled.has(part));
      });

    expect(without.map(at)).toEqual([]);
  });

  it('has no exception that is out of date', () => {
    const named = (name: string) => files.filter(path => basename(path) === name);

    const framed = [...Object.keys(NO_FRAME), ...Object.keys(VIEW_OF_PAGE)].filter(
      name => named(name).length !== 1 || named(name).some(hasFrame),
    );
    const titled = Object.keys(OWN_TITLE).filter(
      name => named(name).length !== 1 || !named(name).every(hasOwnTitle),
    );

    expect([...framed, ...titled]).toEqual([]);
  });
});
