import { describe, it, expect, vi, beforeEach } from 'vitest';
import { flushSync } from 'svelte';
import { userState } from '@platform/user-state';
import {
  ANNOUNCED_RELEASE,
  ANNOUNCED_VERSION,
  LATEST_RELEASE,
  RELEASE_NOTES,
} from '@base/features/onboarding';
import {
  dismissRelease,
  highlightIdForNav,
  isUnseen,
  markNavSeen,
  markSeen,
  reopenRelease,
  unseenRelease,
} from '../whats-new.state.svelte.ts';
import type * as UserStateModule from '@platform/user-state';

const server = vi.hoisted(() => ({
  getUserState: vi.fn(),
  putUserStateEntry: vi.fn(),
}));

vi.mock('@platform/user-state', async original => {
  const real = await original<typeof UserStateModule>();
  return { ...real, userState: real.createUserState(server) };
});

const flush = () => new Promise(resolve => setTimeout(resolve));

beforeEach(() => {
  localStorage.clear();
  server.putUserStateEntry.mockReset();
  server.putUserStateEntry.mockReturnValue({
    response: Promise.resolve({ entry: { version: 2n } }),
  });
});

describe('isUnseen', () => {
  it('is true before anything is marked seen', () => {
    expect(isUnseen('dashboard')).toBe(true);
  });

  it('is false once markSeen is called for that id', () => {
    markSeen('dashboard');
    expect(isUnseen('dashboard')).toBe(false);
  });

  it('marking one id seen does not affect another', () => {
    markSeen('dashboard');
    expect(isUnseen('roles')).toBe(true);
  });

  it('reads the seen flag of the current release version', () => {
    localStorage.setItem(`whats-new-seen:${ANNOUNCED_VERSION}:dashboard`, '1');
    expect(isUnseen('dashboard')).toBe(false);
  });

  it('updates a reactive reader when an id is marked seen', () => {
    const cleanup = $effect.root(() => {
      const unseen = $derived(isUnseen('dashboard'));
      flushSync();
      expect(unseen).toBe(true);

      markSeen('dashboard');
      flushSync();

      expect(unseen).toBe(false);
    });
    cleanup();
  });
});

describe('highlightIdForNav', () => {
  it('finds the highlight id for a nav url this release announces', () => {
    expect(highlightIdForNav('notifications')).toBe('notifications-inbox');
  });

  it('puts a badge on the links of the library and of the marketplace', () => {
    expect(highlightIdForNav('library')).toBe('library');
    expect(highlightIdForNav('marketplace')).toBe('marketplace');
  });

  it('returns undefined for a url with no highlight in this release', () => {
    expect(highlightIdForNav('some-unrelated-page')).toBeUndefined();
  });
});

describe('markNavSeen', () => {
  it('marks seen the highlight that announces the opened link', () => {
    markNavSeen('notifications');
    expect(isUnseen('notifications-inbox')).toBe(false);
  });

  it('ignores a link that no highlight announces', () => {
    markNavSeen('secrets');
    expect(isUnseen('notifications-inbox')).toBe(true);
  });
});

describe('the release announcement', () => {
  it('is the announced version while the user did not dismiss it', () => {
    expect(unseenRelease()).toBe(ANNOUNCED_RELEASE);
    expect(unseenRelease()?.version).toBe('0.8.3');
    expect(LATEST_RELEASE).toBe(RELEASE_NOTES[0]);
    expect(LATEST_RELEASE.version).toBe('0.8.3');
  });

  it('is null after the user dismisses it', () => {
    dismissRelease();
    expect(unseenRelease()).toBeNull();
  });

  it('shows the latest version from the menu once dismissed, then closes', () => {
    dismissRelease();
    reopenRelease();
    expect(unseenRelease()).toBe(LATEST_RELEASE);

    dismissRelease();
    expect(unseenRelease()).toBeNull();
  });

  it.each(['0.7.3', '0.8.0'])('opens one time for a user who dismissed the %s dialog', seen => {
    localStorage.setItem(`whats-new-seen:${seen}:release`, '1');
    expect(unseenRelease()).toBe(ANNOUNCED_RELEASE);

    dismissRelease();
    expect(localStorage.getItem('whats-new-seen:0.8.3:release')).toBe('1');
    expect(unseenRelease()).toBeNull();
  });
});

describe('the flags of 0.7.0', () => {
  it('keep their key, so the people who saw them are not asked again', () => {
    localStorage.setItem('whats-new-seen:0.7.0:library', '1');
    expect(isUnseen('library')).toBe(false);
    expect(isUnseen('agent-labels')).toBe(true);
  });

  it('give the new highlights the key of their own version', () => {
    markSeen('agent-labels');
    markSeen('projects-page');
    expect(localStorage.getItem('whats-new-seen:0.7.2:agent-labels')).toBe('1');
    expect(localStorage.getItem('whats-new-seen:0.7.3:projects-page')).toBe('1');
  });

  it('do not hide the dialog: its flag has the version of the release', () => {
    localStorage.setItem('whats-new-seen:0.7.0:release', '1');
    expect(unseenRelease()).toBe(ANNOUNCED_RELEASE);
  });

  it('are kept from a server entry of 0.7.0', async () => {
    server.getUserState.mockReturnValue({
      response: Promise.resolve({
        entries: [
          {
            key: 'whats-new-seen',
            valueJson: JSON.stringify({ version: '0.7.0', seen: ['release', 'library'] }),
            version: 1n,
          },
        ],
      }),
    });

    userState.load('grace');
    await userState.whenLoaded();
    await flush();

    expect(isUnseen('library')).toBe(false);
    expect(isUnseen('release')).toBe(true);
  });

  it('are kept from a server entry of a later version, with the flags of that version', async () => {
    // An entry that 0.7.3 saved holds the flags of 0.7.0, 0.7.2 and 0.7.3. In a browser with no
    // local flag, no badge comes back as "New": only the dialog shows again.
    server.getUserState.mockReturnValue({
      response: Promise.resolve({
        entries: [
          {
            key: 'whats-new-seen',
            valueJson: JSON.stringify({
              version: '0.7.3',
              seen: ['release', 'library', 'agent-labels', 'projects-page'],
            }),
            version: 1n,
          },
        ],
      }),
    });

    userState.load('joan');
    await userState.whenLoaded();
    await flush();

    expect(isUnseen('library')).toBe(false);
    expect(isUnseen('agent-labels')).toBe(false);
    expect(isUnseen('projects-page')).toBe(false);
    expect(isUnseen('release')).toBe(true);
  });
});

describe('the flags on the server', () => {
  const highlights = RELEASE_NOTES.flatMap(note => note.highlights);
  const known = highlights[0]?.id ?? '';
  const other = highlights[1]?.id ?? '';

  it('merges the flags of the two sides, and tells the readers', async () => {
    localStorage.setItem(`whats-new-seen:${ANNOUNCED_VERSION}:${other}`, '1');
    server.getUserState.mockReturnValue({
      response: Promise.resolve({
        entries: [
          {
            key: 'whats-new-seen',
            valueJson: JSON.stringify({ version: ANNOUNCED_VERSION, seen: ['release', known] }),
            version: 1n,
          },
        ],
      }),
    });

    userState.load('ada');
    await userState.whenLoaded();
    await flush();

    expect(isUnseen('release')).toBe(false);
    expect(isUnseen(known)).toBe(false);
    expect(server.putUserStateEntry).toHaveBeenCalledWith({
      key: 'whats-new-seen',
      valueJson: JSON.stringify({ version: ANNOUNCED_VERSION, seen: ['release', known, other] }),
      expectedVersion: 1n,
    });
  });

  it('writes one time for a flag, because a link marks it at each open', async () => {
    markSeen('notifications-inbox');
    markSeen('notifications-inbox');
    await flush();

    expect(server.putUserStateEntry).toHaveBeenCalledOnce();
  });
});

describe.each(['0.8.0', '0.8.1', '0.8.2', '0.8.3'])('the highlights of %s', version => {
  it('put no new badge in the sidebar', () => {
    const highlights = RELEASE_NOTES.find(note => note.version === version)!.highlights;

    expect(highlights.filter(highlight => highlight.navUrl)).toEqual([]);
  });
});

describe('the highlights of the minor versions of 0.7', () => {
  it('put no new badge in the sidebar: they have no link of the sidebar', () => {
    const minor = RELEASE_NOTES.filter(note =>
      ['0.7.4', '0.7.5', '0.7.6', '0.7.7'].includes(note.version),
    );

    expect(minor.flatMap(note => note.highlights).filter(highlight => highlight.navUrl)).toEqual(
      [],
    );
  });

  it('keep the flag of 0.7.3, the version that the dialog announced', () => {
    const minor = RELEASE_NOTES.filter(note =>
      ['0.7.4', '0.7.5', '0.7.6', '0.7.7'].includes(note.version),
    );

    expect(minor.flatMap(note => note.highlights).every(item => item.since === '0.7.3')).toBe(true);
  });
});
