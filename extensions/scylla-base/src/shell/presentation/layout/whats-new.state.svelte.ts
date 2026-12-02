import { userState } from '@platform/user-state';
import {
  ANNOUNCED_VERSION,
  LATEST_RELEASE,
  RELEASE_NOTES,
  type ReleaseNote,
} from '@base/features/onboarding';

const RELEASE_ID = 'release';

const HIGHLIGHTS = RELEASE_NOTES.flatMap(note => note.highlights);

const SEEN_IDS: readonly string[] = [RELEASE_ID, ...HIGHLIGHTS.map(highlight => highlight.id)];

/** The version of a flag: a highlight keeps the version that announced it. */
const versionOf = (id: string): string =>
  HIGHLIGHTS.find(highlight => highlight.id === id)?.since ?? ANNOUNCED_VERSION;

const seenKey = (id: string) => `whats-new-seen:${versionOf(id)}:${id}`;

interface SeenFlags {
  version: string;
  seen: readonly string[];
}

const hasFlag = (id: string) => localStorage.getItem(seenKey(id)) !== null;

let revision = $state(0);

const flags = (seen: (id: string) => boolean): SeenFlags => ({
  version: ANNOUNCED_VERSION,
  seen: SEEN_IDS.filter(seen),
});

const seenFlags = userState.define<SeenFlags>({
  key: 'whats-new-seen',
  // An entry of the current version has every flag. An older entry has only the flags that
  // its version announced: the 0.7.0 flags stay, and the dialog shows again.
  decode: value => {
    const { version, seen } = (value ?? {}) as Partial<SeenFlags>;
    if (typeof version !== 'string' || !Array.isArray(seen)) return null;
    const current = version === ANNOUNCED_VERSION;
    return flags(id => seen.includes(id) && (current || versionOf(id) === version));
  },
  readLocal: () => {
    const local = flags(hasFlag);
    return local.seen.length > 0 ? local : null;
  },
  writeLocal: (_, { seen }) => {
    seen.forEach(id => localStorage.setItem(seenKey(id), '1'));
    revision += 1;
  },
  merge: (server, local) => flags(id => server.seen.includes(id) || local.seen.includes(id)),
});

/** `markNavSeen` runs at each open of a link: a flag that is set sends nothing. */
export const markSeen = (id: string): void => {
  if (hasFlag(id)) return;
  localStorage.setItem(seenKey(id), '1');
  revision += 1;
  seenFlags.save(flags(hasFlag));
};

/** Reactive. */
export const isUnseen = (id: string): boolean => {
  void revision;
  return !hasFlag(id);
};

export const highlightIdForNav = (navUrl: string): string | undefined =>
  HIGHLIGHTS.find(highlight => highlight.navUrl === navUrl)?.id;

/** The user opened a sidebar link: its "New" badge goes away. */
export const markNavSeen = (navUrl: string): void => {
  const id = highlightIdForNav(navUrl);
  if (id) markSeen(id);
};

/** The user asked for the announcement again, from the menu or the command bar. */
let reopened = $state(false);

export const reopenRelease = (): void => {
  reopened = true;
};

/**
 * Reactive. The notes of the latest version while the announcement is not dismissed, or opened
 * again. A minor version keeps the flag of `ANNOUNCED_VERSION`: the dialog does not open again by
 * itself for a person who dismissed it.
 */
export const unseenRelease = (): ReleaseNote | null =>
  reopened || isUnseen(RELEASE_ID) ? LATEST_RELEASE : null;

export const dismissRelease = (): void => {
  reopened = false;
  markSeen(RELEASE_ID);
};
