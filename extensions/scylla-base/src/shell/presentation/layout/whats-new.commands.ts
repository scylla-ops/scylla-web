import { msg } from '@lingui/core/macro';
import SparklesIcon from '@lucide/svelte/icons/sparkles';
import type { ActionCommand } from '@scylla/core-sdk';
import { LATEST_RELEASE } from '@base/features/onboarding';
import { layoutMessages } from './messages/layout.messages.ts';
import { reopenRelease } from './whats-new.state.svelte.ts';

/** The entry "What's new" of the user menu: it opens the highlights of the latest version again. */
export const whatsNewCommands: readonly ActionCommand[] = [
  {
    id: 'shell.whats-new',
    kind: 'action',
    title: layoutMessages.whatsNewAgain(LATEST_RELEASE.version),
    keywords: msg`release notes changelog news version updates what's new`,
    icon: SparklesIcon,
    place: () => layoutMessages.whatsNewPlace,
    run: reopenRelease,
  },
];
