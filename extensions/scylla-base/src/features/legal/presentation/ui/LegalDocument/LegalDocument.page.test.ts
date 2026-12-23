import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import { EMPTY_OPERATOR, withLegalRepository, type LegalInfo } from '@platform/legal';
import { getQueryClient } from '@scylla/core-sdk';
import { render, withQueryClient } from '@test/render.ts';
import LegalDocumentPage from './LegalDocument.page.svelte';

let teardown: Array<() => void> = [];
let read: ReturnType<typeof vi.fn<() => Promise<LegalInfo>>>;

const markdown = (kind: LegalInfo['documents'][number]['kind'], text: string, title = '') => ({
  kind,
  title,
  content: { type: 'markdown' as const, markdown: text },
  version: '1.0',
  effectiveDate: '2027-01-01',
  acceptanceRequired: false,
  changes: '',
  updatedAt: null,
});

const info: LegalInfo = {
  operator: { ...EMPTY_OPERATOR, name: 'Acme SAS', address: '1 rue de la Paix\n75002 Paris' },
  privacyContact: 'privacy@acme.example',
  documents: [
    // The operator wrote this title in French.
    markdown('legal-notice', '', 'Mentions légales'),
    markdown(
      'privacy',
      '# Privacy policy\n\n## Who we are\n\nWe are **Acme**.\n\n### Your rights\n\nWrite to us.',
    ),
    markdown('cookies', ''),
  ],
};

const open = (kind: string) => {
  read = vi.fn<() => Promise<LegalInfo>>().mockResolvedValue(info);
  const cache = withQueryClient();
  teardown = [
    cache.restore,
    withLegalRepository({ info: read, update: vi.fn() }),
  ];
  return render(LegalDocumentPage, { kind });
};

afterEach(() => teardown.forEach(restore => restore()));

describe('LegalDocumentPage', () => {
  it('keeps the text when a refresh fails', async () => {
    open('privacy');
    const title = await screen.findByRole('heading', { level: 1, name: 'Privacy policy' });
    read.mockRejectedValue(new Error('raw text'));

    await getQueryClient().refetchQueries();

    expect(read).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBe(title);
  });

  it('shows the text with its title, its date, its version and its table of contents', async () => {
    open('privacy');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Privacy policy' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Last updated on .*2027 · Version 1\.0/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Who we are' })).toHaveAttribute(
      'id',
      'who-we-are',
    );
    expect(screen.getByText('Acme').tagName).toBe('STRONG');

    const contents = screen.getByRole('navigation', { name: 'On this page' });
    expect(
      within(contents)
        .getAllByRole('link')
        .map(link => link.getAttribute('href')),
    ).toEqual(['#who-we-are']);
    // The links are texts of the app: the title of the kind, in the language of the UI.
    const others = screen.getByRole('navigation', { name: 'Other documents' });
    expect(within(others).getByRole('link', { name: 'Legal notice' })).toHaveAttribute(
      'href',
      '/legal/legal-notice',
    );
  });

  it('heads the text with the title of the operator, in the language of the text', async () => {
    open('legal-notice');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Mentions légales' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Legal · Legal notice')).toBeInTheDocument();
  });

  it('shows the operator above the text of the legal notice', async () => {
    open('legal-notice');

    expect(
      await screen.findByRole('heading', { name: 'Operator of this service' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Acme SAS', { selector: 'dd' })).toBeInTheDocument();
    expect(screen.getByText('privacy@acme.example')).toBeInTheDocument();
  });

  it('shows the table of the trackers under the cookie policy', async () => {
    open('cookies');

    const table = await screen.findByRole('table', { name: 'Cookies and browser storage' });
    expect(within(table).getByText('__Host-scylla_session')).toBeInTheDocument();
    expect(within(table).getAllByText('Strictly necessary').length).toBeGreaterThan(1);
  });

  it('has no page for a document that is off, or for an unknown kind', async () => {
    open('terms');
    expect(
      await screen.findByRole('heading', { name: 'This document does not exist' }),
    ).toBeInTheDocument();
  });
});
