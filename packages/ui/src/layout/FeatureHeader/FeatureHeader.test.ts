import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { expectNoLayoutShift } from '@test/layout.ts';
import { findTooltip, focusSettled, render, textSnippet } from '@test/render.ts';
import { ignoreSecondClick } from '../second-click.attachments.ts';
import FeatureHeader from './FeatureHeader.svelte';

const toastSuccess = vi.fn();
const toastWarning = vi.fn();
vi.mock('svelte-sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    warning: (...args: unknown[]) => toastWarning(...args),
  },
}));

beforeEach(() => {
  toastSuccess.mockClear();
  toastWarning.mockClear();
});

const deleteButton = () => screen.getByRole('button', { name: 'Delete' });
/** The main action of the confirmation. */
const confirm = async () =>
  userEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }),
  );

const setReducedMotion = (reduce: boolean) => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: reduce && query === '(prefers-reduced-motion: reduce)',
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
};

describe('FeatureHeader', () => {
  it('shows the count and the singular label', () => {
    render(FeatureHeader, { count: 1, label: 'Secret' });

    expect(screen.getByRole('heading')).toHaveTextContent('1 Secret');
  });

  it('switches to the plural label once count > 1', () => {
    render(FeatureHeader, { count: 4, label: 'Secret', pluralLabel: 'Secrets' });

    expect(screen.getByRole('heading')).toHaveTextContent('4 Secrets');
  });

  it('uses the plural label for zero in English', () => {
    render(FeatureHeader, { count: 0, label: 'Secret', pluralLabel: 'Secrets' });

    expect(screen.getByRole('heading')).toHaveTextContent('0 Secrets');
  });

  it('falls back to the singular label when no plural was given, even with count > 1', () => {
    render(FeatureHeader, { count: 4, label: 'Secret' });

    expect(screen.getByRole('heading')).toHaveTextContent('4 Secret');
  });

  it('omits the count block entirely when no count was given', () => {
    render(FeatureHeader, { label: 'Secret' });

    expect(screen.getByRole('heading')).toHaveTextContent(/^Secret$/);
  });

  it('disables "Select all" in its place once everything is already selected', () => {
    render(FeatureHeader, {
      count: 3,
      label: 'Secret',
      onSelectAll: vi.fn(),
      allSelected: true,
    });

    expect(screen.getByRole('button', { name: 'Select all' })).toBeDisabled();
  });

  it('keeps "Select all" and New still when a row is selected, then when all are', async () => {
    const { rerender } = render(FeatureHeader, {
      count: 5,
      label: 'Secret',
      onSelectAll: vi.fn(),
      onClearSelection: vi.fn(),
      onDeleteSelection: vi.fn(),
      onNew: vi.fn(),
    });
    const still = [
      screen.getByRole('button', { name: 'Select all' }),
      screen.getByRole('button', { name: 'New Secret' }),
    ];

    // The row is aligned to the right: Clear and Delete come on its left.
    await expectNoLayoutShift(() => rerender({ selectedCount: 1 }), still, { align: 'end' });
    await expectNoLayoutShift(() => rerender({ selectedCount: 5, allSelected: true }), still, {
      align: 'end',
    });
  });

  it('shows "Clear" only once something is selected', () => {
    const { rerender } = render(FeatureHeader, {
      label: 'Secret',
      selectedCount: 0,
      onClearSelection: vi.fn(),
    });
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();

    void rerender({ label: 'Secret', selectedCount: 2, onClearSelection: vi.fn() });

    expect(screen.getByRole('button', { name: 'Clear' })).toBeInTheDocument();
  });

  it('rolls a new count in while the old one leaves, and swaps it at once with less motion', async () => {
    const { rerender } = render(FeatureHeader, { count: 3, label: 'Secret', pluralLabel: 'Secrets' });

    await rerender({ count: 4, label: 'Secret', pluralLabel: 'Secrets' });
    expect(screen.getByRole('heading')).toHaveTextContent(/^34 Secrets$/);

    setReducedMotion(true);
    await rerender({ count: 5, label: 'Secret', pluralLabel: 'Secrets' });
    expect(screen.getByRole('heading')).toHaveTextContent(/^35 Secrets$/);
  });

  it('fades the selection actions out, and takes them from the input at once', async () => {
    const props = { label: 'Secret', selectedCount: 2, onClearSelection: vi.fn() };
    const { rerender } = render(FeatureHeader, props);

    await rerender({ ...props, selectedCount: 0 });

    const leaving = screen.getByRole('button', { name: 'Clear' }).parentElement as HTMLElement;
    expect(leaving.inert).toBe(true);
  });

  it('removes the selection actions at once for a person who asked for less motion', async () => {
    setReducedMotion(true);
    const props = { label: 'Secret', selectedCount: 2, onClearSelection: vi.fn() };
    const { rerender } = render(FeatureHeader, props);

    await rerender({ ...props, selectedCount: 0 });

    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  });

  it('calls onNew when New is clicked', async () => {
    const onNew = vi.fn();
    render(FeatureHeader, { label: 'Secret', onNew });

    await userEvent.click(screen.getByRole('button', { name: 'New Secret' }));

    expect(onNew).toHaveBeenCalledOnce();
  });

  it('disables New with an explaining tooltip when canNew is false', async () => {
    render(FeatureHeader, { label: 'Secret', onNew: vi.fn(), canNew: false });

    const button = screen.getByRole('button', { name: 'New Secret' });
    expect(button).toHaveAttribute('aria-disabled', 'true');

    await userEvent.hover(button);

    expect(await findTooltip()).toHaveTextContent("You don't have permission to do this.");
  });

  it('shows a caller-supplied reason instead of the generic one', async () => {
    render(FeatureHeader, {
      label: 'Secret',
      onNew: vi.fn(),
      canNew: false,
      newDeniedReason: 'Ask an org admin for CREATE_SECRETS.',
    });

    await userEvent.hover(screen.getByRole('button', { name: 'New Secret' }));

    expect(await findTooltip()).toHaveTextContent('Ask an org admin for CREATE_SECRETS.');
  });

  it('opens a confirmation dialog before deleting, then toasts on success', async () => {
    const onDeleteSelection = vi.fn().mockResolvedValue(undefined);
    render(FeatureHeader, { label: 'Secret', selectedCount: 3, onDeleteSelection });

    await userEvent.click(deleteButton());
    await screen.findByRole('alertdialog');
    expect(onDeleteSelection).not.toHaveBeenCalled();

    await confirm();

    await waitFor(() => expect(onDeleteSelection).toHaveBeenCalledOnce());
    expect(toastSuccess).toHaveBeenCalledWith('3 items deleted');
  });

  it('singularizes the delete-success toast for exactly one item', async () => {
    render(FeatureHeader, {
      label: 'Secret',
      selectedCount: 1,
      onDeleteSelection: vi.fn().mockResolvedValue(undefined),
    });

    await userEvent.click(deleteButton());
    await confirm();

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('1 item deleted'));
  });

  it('counts what was selected, even when the delete clears the selection first', async () => {
    const props = { label: 'Secret', selectedCount: 2, onDeleteSelection: vi.fn() };
    const { rerender } = render(FeatureHeader, props);
    props.onDeleteSelection.mockImplementation(async () => {
      await rerender({ ...props, selectedCount: 0 });
    });

    await userEvent.click(deleteButton());
    await confirm();

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('2 items deleted'));
  });

  it.each([
    [2, 1, '2 items deleted, 1 not deleted'],
    [1, 2, '1 item deleted, 2 not deleted'],
    [0, 3, '0 items deleted, 3 not deleted'],
  ])('counts apart the items that were not deleted: %i and %i', async (deletedCount, failedCount, text) => {
    render(FeatureHeader, {
      label: 'Secret',
      selectedCount: 3,
      onDeleteSelection: vi.fn().mockResolvedValue({ deletedCount, failedCount }),
    });

    await userEvent.click(deleteButton());
    await confirm();

    await waitFor(() => expect(toastWarning).toHaveBeenCalledWith(text));
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('gives the reason of the refusals under the count, in the same message', async () => {
    render(FeatureHeader, {
      label: 'Secret',
      selectedCount: 3,
      onDeleteSelection: vi
        .fn()
        .mockResolvedValue({ deletedCount: 1, failedCount: 2, reasons: ['In use.', 'Not yours.'] }),
    });

    await userEvent.click(deleteButton());
    await confirm();

    await waitFor(() =>
      expect(toastWarning).toHaveBeenCalledExactlyOnceWith('1 item deleted, 2 not deleted', {
        description: 'In use. Not yours.',
      }),
    );
  });

  it('does not toast when the delete call fails, and closes the dialog anyway', async () => {
    render(FeatureHeader, {
      label: 'Secret',
      selectedCount: 2,
      onDeleteSelection: vi.fn().mockRejectedValue(new Error('denied')),
    });

    await userEvent.click(deleteButton());
    await confirm();

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it.each([
    [1, 'Secret', 'Secrets', 'Delete 1 secret?'],
    [3, 'Secret', 'Secrets', 'Delete 3 secrets?'],
    [2, 'API', 'APIs', 'Delete 2 APIs?'],
    [2, 'Secret', undefined, 'Delete 2 secret?'],
  ])('names what it deletes: %i %s', async (selectedCount, label, pluralLabel, title) => {
    render(FeatureHeader, { label, pluralLabel, selectedCount, onDeleteSelection: vi.fn() });

    await userEvent.click(deleteButton());

    const dialog = await screen.findByRole('alertdialog', { name: title });
    expect(within(dialog).getByText("You can't undo this.")).toBeInTheDocument();
  });

  it('follows the selection while the confirmation is open, and closes when nothing is left', async () => {
    const props = {
      label: 'Secret',
      pluralLabel: 'Secrets',
      selectedCount: 3,
      onDeleteSelection: vi.fn(),
    };
    const { rerender } = render(FeatureHeader, props);
    await userEvent.click(deleteButton());
    await screen.findByRole('alertdialog', { name: 'Delete 3 secrets?' });

    await rerender({ ...props, selectedCount: 1 });
    expect(screen.getByRole('alertdialog')).toHaveAccessibleName('Delete 1 secret?');

    await rerender({ ...props, selectedCount: 0 });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    await rerender({ ...props, selectedCount: 2 });
    await focusSettled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(props.onDeleteSelection).not.toHaveBeenCalled();
  });

  it.each(['Cancel', 'Delete'])('keeps its text while it closes (%s)', async answer => {
    const props = { label: 'Secret', pluralLabel: 'Secrets', selectedCount: 3 };
    const onDeleteSelection = vi.fn(() => rerender({ ...props, selectedCount: 0 }));
    const { rerender } = render(FeatureHeader, { ...props, onDeleteSelection });
    await userEvent.click(deleteButton());
    const dialog = await screen.findByRole('alertdialog');
    const title = within(dialog).getByRole('heading');
    const texts: string[] = [];
    const observer = new MutationObserver(() => texts.push(title.textContent ?? ''));
    observer.observe(title, { characterData: true, childList: true, subtree: true });

    await userEvent.click(within(dialog).getByRole('button', { name: answer }));
    if (answer === 'Cancel') await rerender({ ...props, selectedCount: 0 });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    observer.disconnect();

    expect(title).toHaveTextContent('Delete 3 secrets?');
    expect(texts).toEqual([]);
  });

  it('gives the focus to the next action, when "Select all" or "Clear" turns itself off', async () => {
    const onSelectAll = vi.fn(() => void rerender({ selectedCount: 3, allSelected: true }));
    const onClearSelection = vi.fn(() => void rerender({ selectedCount: 0, allSelected: false }));
    const { rerender } = render(FeatureHeader, {
      count: 3,
      label: 'Secret',
      onSelectAll,
      onClearSelection,
    });

    await userEvent.click(screen.getByRole('button', { name: 'Select all' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Clear' })).toHaveFocus());

    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Select all' })).toHaveFocus());
  });

  it('gives the focus to New, after a delete of each item', async () => {
    const onDeleteSelection = vi.fn(async () => {
      await rerender({ count: 0, selectedCount: 0, allSelected: false });
      return { deletedCount: 3, failedCount: 0 };
    });
    const { rerender } = render(FeatureHeader, {
      count: 3,
      label: 'Secret',
      selectedCount: 3,
      allSelected: true,
      onSelectAll: vi.fn(),
      onDeleteSelection,
      onNew: vi.fn(),
    });
    await userEvent.click(deleteButton());
    await confirm();

    await waitFor(() => expect(screen.getByRole('button', { name: 'New Secret' })).toHaveFocus());
  });

  it('starts no second delete while one runs, and says why', async () => {
    let end!: () => void;
    const onDeleteSelection = vi.fn(() => new Promise<void>(resolve => (end = resolve)));
    render(FeatureHeader, { label: 'Secret', selectedCount: 2, onDeleteSelection });
    await userEvent.click(deleteButton());
    await confirm();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());

    // The button stays in its place, turned off.
    expect(deleteButton()).toHaveAttribute('aria-disabled', 'true');
    expect(deleteButton()).toHaveAccessibleDescription('The delete is in progress.');
    await userEvent.click(deleteButton());
    await focusSettled();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onDeleteSelection).toHaveBeenCalledOnce();

    end();
    await waitFor(() => expect(deleteButton()).not.toHaveAttribute('aria-disabled'));
  });

  it('keeps the delete off for a delete that started before the page changed', async () => {
    const onDeleteSelection = vi.fn();
    const { rerender } = render(FeatureHeader, {
      label: 'Secret',
      selectedCount: 2,
      onDeleteSelection,
      deleting: true,
    });

    expect(deleteButton()).toHaveAttribute('aria-disabled', 'true');
    expect(deleteButton()).toHaveAccessibleDescription('The delete is in progress.');

    await rerender({ deleting: false });
    expect(deleteButton()).not.toHaveAttribute('aria-disabled');
  });

  it('turns the delete on again after a call that fails', async () => {
    const onDeleteSelection = vi.fn().mockRejectedValue(new Error('denied'));
    render(FeatureHeader, { label: 'Secret', selectedCount: 2, onDeleteSelection });

    await userEvent.click(deleteButton());
    await confirm();

    await waitFor(() => expect(onDeleteSelection).toHaveBeenCalledOnce());
    await waitFor(() => expect(deleteButton()).not.toHaveAttribute('aria-disabled'));
  });

  it('stops the second click of a double click on "Delete", not the next click', async () => {
    // The dialog that closes takes no click: the second one lands on what is under the button.
    const stop = ignoreSecondClick(document);
    const under = document.body.appendChild(document.createElement('button'));
    const onUnder = vi.fn();
    under.addEventListener('click', onUnder);
    render(FeatureHeader, { label: 'Secret', selectedCount: 2, onDeleteSelection: vi.fn() });
    // Before a confirmation, a double click goes through.
    await fireEvent.click(under, { detail: 2 });
    expect(onUnder).toHaveBeenCalledOnce();
    await userEvent.click(deleteButton());
    await confirm();

    await fireEvent.click(under, { detail: 2 });
    expect(onUnder).toHaveBeenCalledOnce();

    await fireEvent.click(under, { detail: 1, clientX: 40 });
    await fireEvent.click(under, { detail: 2, clientX: 40 });
    expect(onUnder).toHaveBeenCalledTimes(3);
    under.remove();
    stop();
  });

  it('disables the delete action with a tooltip when canDelete is false', async () => {
    render(FeatureHeader, {
      label: 'Secret',
      selectedCount: 2,
      onDeleteSelection: vi.fn(),
      canDelete: false,
      deleteDeniedReason: 'Deleting secrets needs DELETE_SECRETS.',
    });

    expect(deleteButton()).toHaveAttribute('aria-disabled', 'true');

    await userEvent.hover(deleteButton());

    expect(await findTooltip()).toHaveTextContent('Deleting secrets needs DELETE_SECRETS.');
  });

  it('renders extraActions alongside the built-in ones', () => {
    render(FeatureHeader, {
      label: 'Secret',
      onNew: vi.fn(),
      extraActions: textSnippet('Import'),
    });

    expect(screen.getByText('Import')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New Secret' })).toBeInTheDocument();
  });

  it('renders underLabel under the title', () => {
    render(FeatureHeader, { label: 'Secret', underLabel: textSnippet('project: acme') });

    expect(screen.getByText('project: acme')).toBeInTheDocument();
  });
});

describe('FeatureHeader on a phone', () => {
  // `setup.ts` reports the desktop layout before each test; this block reports a phone.
  beforeEach(() => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: true,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  const selectionBar = () =>
    document.querySelector<HTMLElement>('[data-part="feature-header-selection-bar"]');

  it('shrinks "New" to an icon that keeps its accessible name', async () => {
    const onNew = vi.fn();
    render(FeatureHeader, { label: 'Secret', onNew });

    const button = screen.getByRole('button', { name: 'New Secret' });
    // The label stays for screen readers only.
    expect(within(button).getByText('New Secret')).toHaveClass('sr-only');

    await userEvent.click(button);
    expect(onNew).toHaveBeenCalledOnce();
  });

  it('shows no selection bar while nothing is selected', () => {
    render(FeatureHeader, {
      count: 5,
      label: 'Secret',
      onSelectAll: vi.fn(),
      onClearSelection: vi.fn(),
      onDeleteSelection: vi.fn(),
    });

    expect(selectionBar()).toBeNull();
    expect(screen.queryByRole('button', { name: 'Select all' })).not.toBeInTheDocument();
  });

  it('moves the selection actions to a bar that counts the selection', async () => {
    const onSelectAll = vi.fn();
    const onClearSelection = vi.fn();
    render(FeatureHeader, {
      count: 5,
      label: 'Secret',
      selectedCount: 2,
      onSelectAll,
      onClearSelection,
      onDeleteSelection: vi.fn(),
    });

    const bar = within(selectionBar() as HTMLElement);
    expect(bar.getByText('2 selected')).toBeInTheDocument();

    await userEvent.click(bar.getByRole('button', { name: 'Select all' }));
    await userEvent.click(bar.getByRole('button', { name: 'Clear' }));
    expect(onSelectAll).toHaveBeenCalledOnce();
    expect(onClearSelection).toHaveBeenCalledOnce();
    // One set of actions: none left in the header itself.
    expect(screen.getAllByRole('button', { name: 'Clear' })).toHaveLength(1);
  });

  it('shows the actions as icons under 400 px, with their names for a screen reader', () => {
    render(FeatureHeader, {
      count: 5,
      label: 'Secret',
      selectedCount: 2,
      onSelectAll: vi.fn(),
      onClearSelection: vi.fn(),
    });

    const bar = within(selectionBar() as HTMLElement);
    for (const name of ['Clear', 'Select all']) {
      const button = bar.getByRole('button', { name });
      expect(button).toHaveClass('h-11', 'max-[399px]:w-11');
      expect(button.querySelector('svg')).toHaveClass('min-[400px]:hidden');
      expect(within(button).getByText(name)).toHaveClass('max-[399px]:sr-only');
    }
    expect(bar.getByText('2 selected')).toHaveClass('truncate');
  });

  it('floats the bar above the band that an overlay of the shell covers', () => {
    render(FeatureHeader, { label: 'Secret', selectedCount: 2, onClearSelection: vi.fn() });

    expect(selectionBar()).toHaveClass(
      'bottom-[calc(1rem+var(--shell-bottom-inset,0px)+var(--page-footer,0px))]',
    );
  });

  it('still confirms before a delete started from the bar', async () => {
    const onDeleteSelection = vi.fn().mockResolvedValue(undefined);
    render(FeatureHeader, { label: 'Secret', selectedCount: 2, onDeleteSelection });

    await userEvent.click(
      within(selectionBar() as HTMLElement).getByRole('button', { name: 'Delete' }),
    );
    await screen.findByRole('alertdialog');
    expect(onDeleteSelection).not.toHaveBeenCalled();
  });
});
