import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render } from '@test/render.ts';
import { setNavLinks, type AppNavLink } from '@scylla/core-sdk';
import type * as PlatformContext from '@platform/context';
import {
  ANNOUNCED_RELEASE,
  ANNOUNCED_VERSION,
  LATEST_RELEASE,
  RELEASE_NOTES,
} from '@base/features/onboarding';
import { reopenRelease } from '@base/shell/presentation/layout/whats-new.state.svelte.ts';
import WhatsNewDialog from './WhatsNewDialog.svelte';

const navigate = vi.hoisted(() => ({ goToWorkspaceRoute: vi.fn(), navigateTo: vi.fn() }));
vi.mock('@platform/context', async importOriginal => ({
  ...(await importOriginal<typeof PlatformContext>()),
  scyllaNavigate: { goToWorkspaceRoute: navigate.goToWorkspaceRoute },
  navigateTo: navigate.navigateTo,
}));

const title = `What's new in Scylla ${ANNOUNCED_VERSION}`;
const latestTitle = `What's new in Scylla ${LATEST_RELEASE.version}`;

/** The first page of the administration, as the core gives it to a person who may open it. */
const adminLink = {
  href: '/admin/settings',
  url: 'settings',
  title: { id: 'settings' },
  section: { id: 'instance', title: { id: 'instance' } },
} satisfies AppNavLink;

beforeEach(() => {
  localStorage.clear();
  navigate.goToWorkspaceRoute.mockClear();
  navigate.navigateTo.mockClear();
});
afterEach(() => setNavLinks(() => []));

/** The dialog shows the announced version: this puts the highlights of an older one in its place. */
const showHighlightsOf = (version: string) => {
  const announced = ANNOUNCED_RELEASE as { highlights: unknown };
  const original = announced.highlights;
  announced.highlights = RELEASE_NOTES.find(note => note.version === version)!.highlights;
  return () => {
    announced.highlights = original;
  };
};

const cardTitles = (dialog: HTMLElement) =>
  within(dialog)
    .getAllByRole('heading', { level: 3 })
    .map(heading => heading.textContent?.trim());

describe('WhatsNewDialog', () => {
  it('announces its version once, until the user dismisses it', async () => {
    render(WhatsNewDialog);

    expect(await screen.findByText(title)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Got it' }));

    await waitFor(() => expect(screen.queryByText(title)).not.toBeInTheDocument());
    expect(localStorage.getItem(`whats-new-seen:${ANNOUNCED_VERSION}:release`)).toBe('1');
  });

  it('marks Got it as a control that closes the dialog', async () => {
    render(WhatsNewDialog);

    expect(await screen.findByRole('button', { name: 'Got it' })).toHaveAttribute(
      'data-dialog-dismiss',
    );
  });

  it('stays closed for a user who dismissed the dialog of the announced version', () => {
    localStorage.setItem(`whats-new-seen:${ANNOUNCED_VERSION}:release`, '1');
    render(WhatsNewDialog);

    expect(screen.queryByText(title)).not.toBeInTheDocument();
  });

  it('opens again from the menu with the latest version', async () => {
    localStorage.setItem(`whats-new-seen:${ANNOUNCED_VERSION}:release`, '1');
    reopenRelease();
    render(WhatsNewDialog);

    const dialog = await screen.findByRole('dialog', { name: latestTitle });
    expect(dialog).toHaveAccessibleDescription('Forms, dashboard and phone · December 25, 2026');
    expect(cardTitles(dialog)).toEqual([
      'Forms that guide you',
      'Add, from anywhere',
      'A dashboard you can read at every size',
      'Scylla on a phone',
      'Your work stays safe',
      'Even stronger accessibility',
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Got it' }));
    await waitFor(() => expect(screen.queryByText(latestTitle)).not.toBeInTheDocument());
  });

  it('opens the release notes page at the latest version once opened again', async () => {
    localStorage.setItem(`whats-new-seen:${ANNOUNCED_VERSION}:release`, '1');
    reopenRelease();
    render(WhatsNewDialog);

    await userEvent.click(await screen.findByRole('button', { name: 'All the release notes' }));

    expect(navigate.goToWorkspaceRoute).toHaveBeenCalledWith(
      `help/changelog/${LATEST_RELEASE.version}`,
    );
    await waitFor(() => expect(screen.queryByText(latestTitle)).not.toBeInTheDocument());
  });

  it.each(['0.7.0', '0.7.3', '0.8.0'])(
    'shows again for a user who dismissed the %s dialog',
    async seen => {
      localStorage.setItem(`whats-new-seen:${seen}:release`, '1');
      render(WhatsNewDialog);

      expect(await screen.findByText(title)).toBeInTheDocument();
    },
  );

  it('shows at launch the highlights of the announced version only, with no tab', async () => {
    render(WhatsNewDialog);

    const dialog = await screen.findByRole('dialog', { name: "What's new in Scylla 0.8.3" });
    expect(dialog).toHaveAccessibleDescription('Forms, dashboard and phone · December 25, 2026');
    expect(cardTitles(dialog)).toEqual([
      'Forms that guide you',
      'Add, from anywhere',
      'A dashboard you can read at every size',
      'Scylla on a phone',
      'Your work stays safe',
      'Even stronger accessibility',
    ]);
    expect(within(dialog).queryByRole('tab')).not.toBeInTheDocument();
    expect(within(dialog).queryByText('Agents become runners')).not.toBeInTheDocument();
  });

  it('opens the release notes page at the announced version, and closes', async () => {
    render(WhatsNewDialog);

    await userEvent.click(await screen.findByRole('button', { name: 'All the release notes' }));

    expect(navigate.goToWorkspaceRoute).toHaveBeenCalledWith(`help/changelog/${ANNOUNCED_VERSION}`);
    await waitFor(() => expect(screen.queryByText(title)).not.toBeInTheDocument());
    expect(localStorage.getItem(`whats-new-seen:${ANNOUNCED_VERSION}:release`)).toBe('1');
  });

  it('opens the page of a highlight, closes the dialog and marks the highlight seen', async () => {
    const restore = showHighlightsOf('0.7.6');
    render(WhatsNewDialog);

    await userEvent.click(await screen.findByRole('button', { name: 'Open the release notes' }));

    expect(navigate.goToWorkspaceRoute).toHaveBeenCalledWith('help/changelog');
    await waitFor(() => expect(screen.queryByText(title)).not.toBeInTheDocument());
    expect(localStorage.getItem('whats-new-seen:0.7.3:release-notes-page')).toBe('1');
    restore();
  });

  it('gives the administration link only to a person who may open the administration', async () => {
    const restore = showHighlightsOf('0.7.5');
    const { unmount } = render(WhatsNewDialog);
    expect(await screen.findByText('The administration at full width')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Open the administration' }),
    ).not.toBeInTheDocument();
    unmount();

    setNavLinks(() => [adminLink]);
    render(WhatsNewDialog);
    await userEvent.click(await screen.findByRole('button', { name: 'Open the administration' }));

    expect(navigate.navigateTo).toHaveBeenCalledWith('/admin/settings');
    restore();
  });

  it('gives no link to a highlight with no target', async () => {
    const restore = showHighlightsOf('0.7.5');
    render(WhatsNewDialog);

    const card = (await screen.findByText('A cron that no longer piles up')).closest('li');
    expect(card).not.toBeNull();
    expect(within(card as HTMLElement).queryByRole('button')).not.toBeInTheDocument();
    restore();
  });
});
