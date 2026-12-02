import { describe, it, expect, vi, beforeEach } from 'vitest';
import { flushSync } from 'svelte';
import { userState } from '@platform/user-state';
import { WHATS_NEW } from '@base/shell/whats-new.ts';
import {
  dismissRelease,
  highlightIdForNav,
  isNewInRelease,
  isUnseen,
  markNavSeen,
  markSeen,
  tabHasNew,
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
    localStorage.setItem(`whats-new-seen:${WHATS_NEW.version}:dashboard`, '1');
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
  it('is the current release while the user did not dismiss it', () => {
    expect(unseenRelease()).toBe(WHATS_NEW);
  });

  it('is null after the user dismisses it', () => {
    dismissRelease();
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
    expect(unseenRelease()).toBe(WHATS_NEW);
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
});

describe('the flags on the server', () => {
  const known = WHATS_NEW.highlights[0]?.id ?? '';
  const other = WHATS_NEW.highlights[1]?.id ?? '';

  it('merges the flags of the two sides, and tells the readers', async () => {
    localStorage.setItem(`whats-new-seen:${WHATS_NEW.version}:${other}`, '1');
    server.getUserState.mockReturnValue({
      response: Promise.resolve({
        entries: [
          {
            key: 'whats-new-seen',
            valueJson: JSON.stringify({ version: WHATS_NEW.version, seen: ['release', known] }),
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
      valueJson: JSON.stringify({ version: WHATS_NEW.version, seen: ['release', known, other] }),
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

describe('the new highlights of the dialog', () => {
  const find = (id: string) => WHATS_NEW.highlights.find(highlight => highlight.id === id)!;

  it('are all new for a user who saw nothing', () => {
    expect(WHATS_NEW.tabs.every(tabHasNew)).toBe(true);
  });

  it('are only the 0.7.3, 0.7.4 and 0.7.5 ones for a user who dismissed the 0.7.2 dialog', () => {
    localStorage.setItem('whats-new-seen:0.7.2:release', '1');

    expect(isNewInRelease(find('projects-page'))).toBe(true);
    expect(isNewInRelease(find('custom-icons'))).toBe(true);
    expect(isNewInRelease(find('command-bar-more'))).toBe(true);
    expect(isNewInRelease(find('smooth-ui'))).toBe(true);
    expect(isNewInRelease(find('command-bar-search'))).toBe(false);
    expect(isNewInRelease(find('log-viewer'))).toBe(false);
    expect(isNewInRelease(find('new-look'))).toBe(false);
    expect(WHATS_NEW.tabs.filter(tabHasNew)).toEqual(['0.7.5', '0.7.4', '0.7.3']);
  });

  it('keep the 0.7.4 and 0.7.5 minor fixes seen for a user who dismissed the 0.7.3 dialog', () => {
    localStorage.setItem('whats-new-seen:0.7.3:release', '1');

    expect(isNewInRelease(find('minor-fixes-074'))).toBe(false);
    expect(isNewInRelease(find('minor-fixes-075'))).toBe(false);
    expect(tabHasNew('0.7.4')).toBe(false);
    expect(tabHasNew('0.7.5')).toBe(false);
    expect(WHATS_NEW.version).toBe('0.7.3');
    expect(unseenRelease()).toBeNull();
  });

  it('are all seen once the 0.7.3 dialog is dismissed', () => {
    dismissRelease();

    expect(WHATS_NEW.tabs.filter(tabHasNew)).toEqual([]);
  });

  it('drop the new flag of a highlight whose link the user opened', () => {
    markNavSeen('projects');

    expect(isNewInRelease(find('projects-page'))).toBe(false);
    expect(tabHasNew('0.7.3')).toBe(true);
  });

  it('do not include the deleted sign-up mail highlight', () => {
    expect(WHATS_NEW.highlights.some(highlight => highlight.id === 'verify-email')).toBe(false);
  });
});
