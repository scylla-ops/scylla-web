import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { messages } from '../../locales/fr/messages.ts';
import { render } from '@test/render.ts';
import { withLocale } from '@test/i18n.ts';
import FeatureHeader from './FeatureHeader.svelte';

/** The placeholder name is part of the msgid: a renamed placeholder would lose the French plural. */
const toastSuccess = vi.fn();
const toastWarning = vi.fn();
vi.mock('svelte-sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    warning: (...args: unknown[]) => toastWarning(...args),
  },
}));

withLocale('fr', messages);

beforeEach(() => {
  toastSuccess.mockClear();
  toastWarning.mockClear();
});

const deleteButton = () => screen.getByRole('button', { name: 'Supprimer' });
/** The main action of the confirmation. */
const confirm = async () =>
  userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Supprimer' }),
  );

describe('FeatureHeader in French', () => {
  it('keeps the singular label for zero, as French does', () => {
    render(FeatureHeader, { count: 0, label: 'Rôle', pluralLabel: 'Rôles' });

    expect(screen.getByRole('heading')).toHaveTextContent('0 rôle');
  });

  it('writes the noun after the count in lower case', () => {
    render(FeatureHeader, { count: 3, label: 'Projet', pluralLabel: 'Projets' });

    expect(screen.getByRole('heading')).toHaveTextContent(/^3 projets$/);
  });

  it('keeps the capital of the title while the count loads', () => {
    render(FeatureHeader, { label: 'Projet', pluralLabel: 'Projets' });

    expect(screen.getByRole('heading')).toHaveTextContent(/^Projets$/);
  });

  it('keeps an acronym after the count', () => {
    render(FeatureHeader, { count: 2, label: 'API', pluralLabel: 'APIs' });

    expect(screen.getByRole('heading')).toHaveTextContent(/^2 APIs$/);
  });

  it('interpolates the label into the New button', () => {
    render(FeatureHeader, { label: 'pipeline', onNew: vi.fn() });

    expect(screen.getByRole('button', { name: 'Nouveau pipeline' })).toBeInTheDocument();
  });

  it('picks the singular plural form, substituting the count for #', async () => {
    render(FeatureHeader, {
      label: 'pipeline',
      selectedCount: 1,
      onDeleteSelection: vi.fn().mockResolvedValue(undefined),
    });

    await userEvent.click(deleteButton());
    await confirm();

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('1 élément supprimé'));
  });

  it('picks the plural form for a count above one', async () => {
    render(FeatureHeader, {
      label: 'pipeline',
      selectedCount: 3,
      onDeleteSelection: vi.fn().mockResolvedValue(undefined),
    });

    await userEvent.click(deleteButton());
    await confirm();

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('3 éléments supprimés'));
  });

  it.each([
    [2, 1, '2 éléments supprimés, 1 non supprimé'],
    [0, 3, '0 élément supprimé, 3 non supprimés'],
  ])('counts apart what was not deleted: %i and %i', async (deletedCount, failedCount, text) => {
    render(FeatureHeader, {
      label: 'pipeline',
      selectedCount: 3,
      onDeleteSelection: vi.fn().mockResolvedValue({ deletedCount, failedCount }),
    });

    await userEvent.click(deleteButton());
    await confirm();

    await waitFor(() => expect(toastWarning).toHaveBeenCalledWith(text));
  });

  it.each([
    [1, 'Projet', 'Projets', 'Supprimer 1 projet\u00a0?'],
    [3, 'Déclencheur', 'Déclencheurs', 'Supprimer 3 déclencheurs\u00a0?'],
    [2, 'API', 'APIs', 'Supprimer 2 APIs\u00a0?'],
  ])('names what the confirmation deletes: %i %s', async (selectedCount, label, plural, title) => {
    render(FeatureHeader, {
      label,
      pluralLabel: plural,
      selectedCount,
      onDeleteSelection: vi.fn(),
    });

    await userEvent.click(deleteButton());

    const dialog = await screen.findByRole('alertdialog', { name: title });
    expect(within(dialog).getByText('Cette action est définitive.')).toBeInTheDocument();
  });
});
