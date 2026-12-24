export const loadOnboardingTour = () =>
  import('./presentation/ui/OnboardingTour/OnboardingTour.svelte');

/** Starts a guided tour from anywhere, for example from the notes of a release. */
export const startTourById = (tourId: string) =>
  import('./presentation/start-tour.ts').then(({ startTourById: start }) => start(tourId));

export { waitsForWelcome } from './presentation/new-account.ts';

/** The notes of each version: the release notes page, the What's new dialog and the sidebar badges. */
export {
  ANNOUNCED_RELEASE,
  ANNOUNCED_VERSION,
  LATEST_RELEASE,
  RELEASE_NOTES,
  type ReleaseHighlight,
  type ReleaseNote,
} from './presentation/release-notes.ts';
export { highlightAction } from './presentation/highlight-target.ts';
export { releaseDate } from './presentation/presenters/release-notes.presenter.ts';
