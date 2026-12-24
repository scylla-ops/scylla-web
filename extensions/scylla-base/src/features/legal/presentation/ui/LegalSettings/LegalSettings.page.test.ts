import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { toast } from 'svelte-sonner';
import { PermissionScope, permissionsStore } from '@platform/authz';
import {
  EMPTY_OPERATOR,
  withLegalRepository,
  type LegalInfo,
  type LegalRepository,
} from '@platform/legal';
import { getQueryClient } from '@scylla/core-sdk';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { expectNoLayoutShift } from '@test/layout.ts';
import { findFloating, render, withQueryClient } from '@test/render.ts';
import LegalSettingsPage from './LegalSettings.page.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

let teardown: Array<() => void> = [];
let update: Mock<LegalRepository['update']>;
let read: Mock<LegalRepository['info']>;

const info: LegalInfo = {
  operator: { ...EMPTY_OPERATOR, name: 'Acme SAS' },
  privacyContact: '',
  documents: [
    {
      kind: 'terms',
      title: '',
      content: { type: 'markdown', markdown: '# Terms' },
      version: '1.0',
      effectiveDate: null,
      acceptanceRequired: false,
      changes: '',
      updatedAt: null,
    },
  ],
};

const setUp = (load: LegalRepository['info'] = () => Promise.resolve(info)) => {
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  } as never);
  update = vi.fn<LegalRepository['update']>().mockResolvedValue(info);
  read = vi.fn<LegalRepository['info']>(load);
  const cache = withQueryClient();
  teardown = [cache.restore, withLegalRepository({ info: read, update })];
  render(LegalSettingsPage);
};

const rowOf = async (title: string) =>
  (await screen.findByText(title, { selector: 'p' })).closest('li') as HTMLElement;

beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

describe('LegalSettingsPage', () => {
  it('turns a document into a link to a page of the operator', async () => {
    setUp();
    const user = userEvent.setup();
    const row = await rowOf('Privacy policy');

    await user.click(within(row).getByRole('combobox', { name: 'Content of Privacy policy' }));
    await user.click(await findFloating('option', 'Link'));
    await user.type(
      within(row).getByLabelText('Address of the page'),
      'https://acme.example/privacy',
    );
    // The title of the operator has one language: the menus and the links show the kind.
    expect(within(row).getByLabelText('Title')).toHaveAccessibleDescription(
      'The page of the document shows this title. The menus and the links show "Privacy policy" in the language of the user.',
    );
    // Only the terms ask an acceptance: no list of what changes.
    expect(within(row).queryByLabelText('What changes')).not.toBeInTheDocument();
    await user.click(within(row).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        documents: [
          {
            kind: 'privacy',
            title: '',
            content: { type: 'url', url: 'https://acme.example/privacy' },
            version: '',
            effectiveDate: '',
            acceptanceRequired: false,
            changes: '',
          },
        ],
      }),
    );
  });

  it('turns off Save of the other cards while one card saves', async () => {
    setUp();
    const answer = await update({});
    let end: () => void = () => undefined;
    update.mockReturnValue(new Promise(resolve => (end = () => resolve(answer))));
    await userEvent.type(await screen.findByLabelText('Contact'), 'legal@acme.example');
    const saves = screen.getAllByRole('button', { name: /^(Save|Publish)/ });

    await userEvent.click(saves[0]);

    expect(saves[0]).toHaveAttribute('aria-busy', 'true');
    expect(saves.length).toBeGreaterThan(2);
    saves.slice(1).forEach(save => expect(save).toBeDisabled());

    end();
    await waitFor(() => saves.forEach(save => expect(save).toBeEnabled()));
  });

  it('publishes a new version of the terms that users must accept', async () => {
    setUp();
    const user = userEvent.setup();
    const row = await rowOf('Terms of service');

    const version = within(row).getByLabelText('Version');
    await user.clear(version);
    await user.type(version, '2.0');
    await user.type(within(row).getByLabelText('What changes'), 'Export of your data. ');
    await user.click(
      within(row).getByRole('switch', { name: 'Users must accept this version again' }),
    );
    await user.click(within(row).getByRole('button', { name: 'Publish version 2.0' }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        documents: [
          expect.objectContaining({
            kind: 'terms',
            version: '2.0',
            acceptanceRequired: true,
            changes: 'Export of your data.',
          }),
        ],
      }),
    );
  });

  it('pushes nothing down at the first change or in the preview of a document', async () => {
    setUp();
    const user = userEvent.setup();
    const row = await rowOf('Terms of service');
    // The next document: the parts of the terms come before it in the flow.
    const next = row.nextElementSibling as HTMLElement;

    await expectNoLayoutShift(() => user.type(within(row).getByLabelText('Title'), 'Terms'), next);
    await expectNoLayoutShift(
      () => user.click(within(row).getByRole('button', { name: 'Preview' })),
      next,
    );
    expect(within(row).getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('never sends a card with nothing changed, and asks for the address of a link', async () => {
    setUp();
    const user = userEvent.setup();
    await rowOf('Terms of service');
    const saves = screen.getAllByRole('button', { name: /^(Save|Publish version)/ });

    for (const save of saves) await user.click(save);
    expect(toast.info).toHaveBeenCalledTimes(saves.length);
    expect(toast.info).toHaveBeenCalledWith('No changes to save.', { id: 'no-changes' });

    const other = await rowOf('Privacy policy');
    await user.click(within(other).getByRole('combobox', { name: 'Content of Privacy policy' }));
    await user.click(await findFloating('option', 'Link'));
    await user.click(within(other).getByRole('button', { name: 'Save' }));
    const address = within(other).getByLabelText('Address of the page');
    await waitFor(() => expect(address).toHaveFocus());
    expect(address).toHaveAccessibleDescription('Fill in this field.');
    expect(update).not.toHaveBeenCalled();
  });

  it('keeps the page and the text that is not saved when a refresh fails', async () => {
    setUp();
    const contact = await screen.findByLabelText('Contact');
    await userEvent.type(contact, 'legal@acme.example');
    read.mockRejectedValue(new Error('raw text'));

    await getQueryClient().refetchQueries();

    expect(read).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Contact')).toBe(contact);
    expect(contact).toHaveValue('legal@acme.example');
  });

  it('shows the error with a retry when the first load fails, and keeps it during the retry', async () => {
    setUp(() => Promise.reject(new Error('raw text')));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("We couldn't load the legal texts");
    const retry = within(alert).getByRole('button', { name: 'Try again' });

    let arrive: (value: LegalInfo) => void = () => undefined;
    read.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    await userEvent.click(retry);
    await waitFor(() => expect(retry).toHaveAttribute('aria-disabled', 'true'));
    expect(screen.getByRole('alert')).toBe(alert);

    arrive(info);
    expect(await screen.findByLabelText('Contact')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('tells a cut network in the words of the app, not with the text of the browser', async () => {
    const cut = new ScyllaError('Failed to fetch', { code: 'UNAVAILABLE', raw: true });
    setUp(() => Promise.reject(cut));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("Can't reach the server. Try again in a moment.");
    expect(alert).not.toHaveTextContent('Failed to fetch');
  });

  it('saves the operator, and shows the banner as off while every tracker is exempt', async () => {
    setUp();
    const user = userEvent.setup();

    const contact = await screen.findByLabelText('Contact');
    await user.type(contact, 'legal@acme.example');
    await user.click(screen.getAllByRole('button', { name: 'Save' })[0]);

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        operator: { ...EMPTY_OPERATOR, name: 'Acme SAS', contact: 'legal@acme.example' },
      }),
    );
    expect(
      screen.getByText(
        /No tracker needs consent: the registry lists \d+ strictly necessary items\./,
      ),
    ).toBeInTheDocument();
  });
});
