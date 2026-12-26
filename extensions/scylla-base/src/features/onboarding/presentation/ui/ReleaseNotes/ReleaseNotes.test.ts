import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { tick } from 'svelte';
import { fromStore, writable } from 'svelte/store';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { setAppNavigator } from '@scylla/core-sdk';
import { installTestNavigator } from '@test/navigator.ts';
import { render } from '@test/render.ts';
import { SEARCH_DELAY_MS } from './release-notes-page.state.svelte.ts';
import ReleaseNotesPage from './ReleaseNotes.page.svelte';

let restore: () => void = () => {};

const grant = (...permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        {
          scope: PermissionScope.WORKSPACE,
          scopeId: 'ws-1',
          access: { kind: 'restricted', permissions },
        },
      ],
    },
  });

const open = (options: { version?: string; search?: string } = {}) => {
  const navigator = installTestNavigator({
    pathname: `/acme/help/changelog${options.version ? `/${options.version}` : ''}`,
    search: options.search,
    params: { workspaceSlug: 'acme', ...(options.version && { version: options.version }) },
  });
  restore = navigator.restore;
  render(ReleaseNotesPage, { workspaceSlug: 'acme', version: options.version });
  return navigator;
};

/**
 * The page under a router that it follows: `go` is a link from outside the page (the command bar,
 * the dialog, Back), and a navigation of the page changes the address too.
 */
const openRouted = (url: string) => {
  const address = writable(url);
  const current = fromStore(address);
  const pathname = () => current.current.split('?')[0] ?? '';
  const navigate = vi.fn((to: string) => address.set(to));
  setAppNavigator({
    navigate,
    back: vi.fn(),
    pathname,
    search: () => current.current.slice(pathname().length),
    params: () => {
      const version = pathname().split('/changelog/')[1];
      return { workspaceSlug: 'acme', ...(version && { version }) };
    },
    trail: () => [],
  });
  restore = () => setAppNavigator(null);
  render(ReleaseNotesPage, { workspaceSlug: 'acme', version: pathname().split('/changelog/')[1] });
  return { navigate, go: (to: string) => address.set(to) };
};

/** The stub of the setup of the tests. */
const scrolls = () => vi.mocked(Element.prototype.scrollIntoView);
/** The element of the last scroll. */
const scrolled = () => scrolls().mock.contexts.at(-1) as HTMLElement | undefined;
const settle = async () => {
  await tick();
  await tick();
};
const indexCurrent = () =>
  within(screen.getByRole('navigation', { name: 'Versions' })).getByRole('link', {
    current: 'location',
  });

const versionHeadings = () =>
  screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent?.trim());

/** The versions that the index does not grey out. */
const indexed = () =>
  within(screen.getByRole('navigation', { name: 'Versions' }))
    .getAllByRole('link')
    .filter(link => link.getAttribute('aria-disabled') !== 'true')
    .map(link => link.textContent?.trim().split(/\s/)[0]);

beforeEach(() => {
  contextStore.setState({ workspace: { id: 'ws-1', name: 'acme', slug: 'acme' } });
  // Each part goes at once: a filtered row leaves the DOM in the test.
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('reduce'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
});

afterEach(() => {
  restore();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  permissionsStore.setState({ permissions: null });
});

describe('ReleaseNotes page', () => {
  it('shows every version from the newest, the latest one marked', () => {
    open();

    expect(versionHeadings()).toEqual([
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
    expect(screen.getByText('Latest version')).toBeInTheDocument();
    // 0.8.0 and 0.7.0, the first version of each line.
    expect(screen.getAllByText('Major version')).toHaveLength(2);
    expect(screen.getByRole('radio', { name: /All/ })).toHaveAttribute('aria-checked', 'true');
  });

  it('counts under the index the versions of the latest line only', () => {
    open();

    const index = screen.getByRole('navigation', { name: 'Versions' });
    expect(within(index).getByText('Line 0.8 · 8 versions')).toBeInTheDocument();
  });

  it('marks in the index the version of a link', () => {
    open({ version: '0.7.3' });

    const current = within(screen.getByRole('navigation', { name: 'Versions' })).getByRole('link', {
      current: 'location',
    });
    expect(current).toHaveTextContent('0.7.3');
    expect(current).toHaveAttribute('href', '/acme/help/changelog/0.7.3');
  });

  it('keeps the lines of one kind, with no card, and writes the kind in the URL', async () => {
    const { navigate } = open();

    await userEvent.click(screen.getByRole('radio', { name: /Fixes/ }));

    expect(navigate).toHaveBeenCalledWith('/acme/help/changelog?type=fixed', { replace: true });
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Waiting queues under control' })).toBeNull(),
    );
    expect(screen.getAllByText('Fixed').length).toBeGreaterThan(0);
    expect(screen.queryByText('Improved')).not.toBeInTheDocument();
  });

  it('opens with the kind and the search of a copied link', () => {
    open({ search: '?type=added&q=cron' });

    expect(screen.getByRole('radio', { name: /New features/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('searchbox', { name: 'Search the release notes' })).toHaveValue('cron');
    expect(screen.queryByText('Fixed')).not.toBeInTheDocument();
  });

  it('keeps the versions that mention each word of a search, and underlines the words', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { navigate } = open();

    await userEvent.type(
      screen.getByRole('searchbox', { name: 'Search the release notes' }),
      'cron',
    );

    // The words of the line are underlined too: the text is in several elements.
    expect(
      await screen.findByText(
        (_, element) => element?.tagName === 'P' && /results for “cron”/.test(element.textContent),
      ),
    ).toBeInTheDocument();
    expect(indexed().length).toBeLessThan(6);
    const marks = document.querySelectorAll('span.underline');
    expect([...marks].every(mark => mark.textContent?.toLowerCase() === 'cron')).toBe(true);
    expect(marks.length).toBeGreaterThan(0);

    await vi.advanceTimersByTimeAsync(SEARCH_DELAY_MS);
    expect(navigate).toHaveBeenLastCalledWith('/acme/help/changelog?q=cron', { replace: true });
  });

  it('says that nothing matches, and clears the search', async () => {
    open({ search: '?q=zzzz' });

    // In the live region: a reader of the screen hears it.
    expect(screen.getByText('No result for “zzzz”').closest('[aria-live]')).not.toBeNull();
    // The x of the field, then the action of the empty state.
    const [, action] = screen.getAllByRole('button', { name: 'Clear search' });
    await userEvent.click(action);

    expect(versionHeadings()).toHaveLength(16);
    // The focus goes back to the field, for the next search.
    expect(screen.getByRole('searchbox', { name: 'Search the release notes' })).toHaveFocus();
  });

  it('puts the search field before the filter of the kinds, with "/" to reach it', async () => {
    open();
    const search = screen.getByRole('searchbox', { name: 'Search the release notes' });
    const kinds = screen.getByRole('group', { name: 'Type of change' });

    expect(search.compareDocumentPosition(kinds) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(search).toHaveAttribute('aria-keyshortcuts', '/');
    await userEvent.keyboard('/');
    expect(search).toHaveFocus();
  });

  it('names the kind of change when only the other kinds match, and shows them all', async () => {
    const { navigate } = open({ search: '?type=fixed&q=avatar%20render' });

    expect(screen.getByText('No result in “Fixes” for “avatar render”')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show all the types' }));

    expect(navigate).toHaveBeenLastCalledWith('/acme/help/changelog?q=avatar+render', {
      replace: true,
    });
  });

  it('keeps a version whose summary holds the words, with all its notes', () => {
    open({ search: '?q=know%20why' });

    expect(versionHeadings()).toContain('0.7.1');
    expect(screen.getByText('Labels for your runners')).toBeInTheDocument();
  });

  it('writes the version of an index click in the address, and keeps the query', async () => {
    const { navigate } = open({ search: '?type=fixed' });
    const index = within(screen.getByRole('navigation', { name: 'Versions' }));

    await userEvent.click(index.getByRole('link', { name: /0\.7\.3/ }));

    expect(navigate).toHaveBeenLastCalledWith('/acme/help/changelog/0.7.3?type=fixed', {
      replace: true,
    });
    expect(index.getByRole('link', { current: 'location' })).toHaveTextContent('0.7.3');
  });

  it('leaves a click with Ctrl or Cmd on the index to the browser', async () => {
    const { navigate } = open();
    const link = within(screen.getByRole('navigation', { name: 'Versions' })).getByRole('link', {
      name: /0\.7\.3/,
    });
    // Reads the click after the page, then stops it: jsdom has no tab to open.
    let prevented: boolean | undefined;
    const read = (event: Event) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    };
    window.addEventListener('click', read);
    await fireEvent.click(link, { ctrlKey: true });
    window.removeEventListener('click', read);

    expect(prevented).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('opens at the top with a version that is no selector', async () => {
    vi.mocked(Element.prototype.scrollIntoView).mockClear();
    // A selector of this value throws: an unhandled rejection fails the run.
    open({ version: '"]' });
    await tick();

    expect(versionHeadings()).toHaveLength(16);
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
  });

  describe('a link from outside the page, which stays mounted', () => {
    it('scrolls to its version, marks it in the index, and keeps the kind', async () => {
      const { navigate, go } = openRouted('/acme/help/changelog/0.7.3?type=added');
      await settle();
      scrolls().mockClear();

      go('/acme/help/changelog/0.7.4');
      await settle();

      expect(scrolls()).toHaveBeenCalledOnce();
      expect(scrolled()).toHaveAttribute('id', 'v0.7.4');
      expect(indexCurrent()).toHaveTextContent('0.7.4');
      expect(navigate).toHaveBeenLastCalledWith('/acme/help/changelog/0.7.4?type=added', {
        replace: true,
      });
      expect(screen.getByRole('radio', { name: /New features/ })).toHaveAttribute(
        'aria-checked',
        'true',
      );
    });

    it('clears a kind that hides its version', async () => {
      const { navigate, go } = openRouted('/acme/help/changelog/0.7.3?type=fixed');
      await settle();
      scrolls().mockClear();

      // 0.7.5 fixes nothing.
      go('/acme/help/changelog/0.7.5');
      await settle();

      expect(navigate).toHaveBeenLastCalledWith('/acme/help/changelog/0.7.5', { replace: true });
      expect(screen.getByRole('radio', { name: /All/ })).toHaveAttribute('aria-checked', 'true');
      expect(scrolled()).toHaveAttribute('id', 'v0.7.5');
    });

    it('scrolls to the top for the page with no version', async () => {
      const { go } = openRouted('/acme/help/changelog/0.7.3');
      await settle();
      scrolls().mockClear();

      go('/acme/help/changelog');
      await settle();

      expect(scrolled()).toContainElement(screen.getByRole('heading', { level: 1 }));
      expect(indexCurrent()).toHaveTextContent('0.8.7');
    });

    it('does not scroll a second time for the address that a jump of the index writes', async () => {
      const { navigate } = openRouted('/acme/help/changelog/0.7.3');
      await settle();
      scrolls().mockClear();

      await userEvent.click(
        within(screen.getByRole('navigation', { name: 'Versions' })).getByRole('link', {
          name: /0\.7\.5/,
        }),
      );
      await settle();

      expect(navigate).toHaveBeenLastCalledWith('/acme/help/changelog/0.7.5', { replace: true });
      expect(scrolls()).toHaveBeenCalledOnce();
      expect(scrolled()).toHaveAttribute('id', 'v0.7.5');
    });
  });

  it('gives a link to a highlight only to a user who may use it', () => {
    grant();
    open();
    expect(screen.queryByRole('button', { name: 'Add members' })).not.toBeInTheDocument();
    restore();
    document.body.replaceChildren();

    grant(Permission.LIST_WORKSPACE_MEMBERS);
    open();
    expect(screen.getByRole('button', { name: 'Add members' })).toBeInTheDocument();
  });

  it('names the copy button of each version after its version', () => {
    open();

    expect(screen.getByRole('button', { name: 'Copy the link of 0.7.5' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy the link of 0.7.0' })).toBeInTheDocument();
  });
});
