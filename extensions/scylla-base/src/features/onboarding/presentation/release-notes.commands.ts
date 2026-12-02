import NewspaperIcon from '@lucide/svelte/icons/newspaper';
import { routeParams, type CommandDefinition } from '@scylla/core-sdk';
import { t } from '@scylla/ui/i18n';
import { releaseNotesMessages } from './messages/release-notes.messages.ts';
import { releaseDate } from './presenters/release-notes.presenter.ts';
import { LATEST_RELEASE, RELEASE_NOTES, type ReleaseNote } from './release-notes.ts';

const versionPath = (version: string) => (): string | null => {
  const { workspaceSlug } = routeParams();
  return workspaceSlug ? `/${workspaceSlug}/help/changelog/${version}` : null;
};

/** Reactive. The title of a version, then "Latest" or its day, as the index of the page. */
const versionPlace = (note: ReleaseNote) => (): string =>
  `${t(note.title)} · ${
    note === LATEST_RELEASE ? t(releaseNotesMessages.latest) : releaseDate(note.date, 'short')
  }`;

/**
 * One row per version in the command bar: it opens the release notes at that version. The newest
 * version comes first, as on the page (`order`).
 */
export const releaseNotesCommands: readonly CommandDefinition[] = RELEASE_NOTES.map(
  (note, index) => ({
    id: `onboarding.release-notes.${note.version}`,
    kind: 'go',
    title: releaseNotesMessages.versionCommand(note.version),
    keywords: releaseNotesMessages.keywords,
    icon: NewspaperIcon,
    place: versionPlace(note),
    order: index,
    path: versionPath(note.version),
  }),
);
