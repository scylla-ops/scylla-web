import type { ScyllaModule } from '@scylla/core-sdk';
import NewspaperIcon from '@lucide/svelte/icons/newspaper';
import SparklesIcon from '@lucide/svelte/icons/sparkles';
import { userState } from '@platform/user-state';
import { DefaultOnboardingRepository } from './infrastructure/default-onboarding.repository.ts';
import { onboardingMessages } from './presentation/messages/onboarding.messages.ts';
import { releaseNotesMessages } from './presentation/messages/release-notes.messages.ts';
import { RELEASE_NOTES } from './presentation/release-notes.ts';
import { releaseNotesCommands } from './presentation/release-notes.commands.ts';

const onboardingRepository = new DefaultOnboardingRepository(userState);

const releaseNotesPage = () => import('./presentation/ui/ReleaseNotes/ReleaseNotes.page.svelte');

export const OnboardingModule = {
  id: 'onboarding',
  domain: {
    onboardingRepository: onboardingRepository,
  },
  commands: releaseNotesCommands,
  routes: {
    workspace: [
      {
        // The user menu opens it ("Help & tours"): its links are the `help` section of the shell.
        path: 'help',
        breadcrumb: () => ({ label: onboardingMessages.helpTitle }),
        children: [
          { redirect: 'tours' },
          {
            path: 'tours',
            breadcrumb: () => ({ label: onboardingMessages.guidedTours }),
            page: () => import('./presentation/ui/HelpPage/Help.page.svelte'),
            nav: { section: 'help', title: onboardingMessages.guidedTours, icon: SparklesIcon },
          },
          {
            path: 'changelog',
            breadcrumb: () => ({ label: releaseNotesMessages.releaseNotes }),
            page: releaseNotesPage,
            nav: {
              section: 'help',
              title: releaseNotesMessages.releaseNotes,
              icon: NewspaperIcon,
              keywords: releaseNotesMessages.keywords,
            },
            children: [
              {
                // A link to one version: the same page, scrolled to it. An unknown version has
                // no crumb, and the page shows all the versions. A jump of the index writes the
                // version here and keeps the page mounted.
                path: ':version',
                inPageParams: ['version'],
                breadcrumb: ({ version }) =>
                  RELEASE_NOTES.some(note => note.version === version)
                    ? { label: version ?? '' }
                    : null,
                page: releaseNotesPage,
              },
            ],
          },
        ],
      },
    ],
  },
} satisfies ScyllaModule;
