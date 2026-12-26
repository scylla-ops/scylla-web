import { msg } from '@lingui/core/macro';
import type { MessageDescriptor } from '@lingui/core';
import Bell from '@lucide/svelte/icons/bell';
import Blocks from '@lucide/svelte/icons/blocks';
import CalendarClock from '@lucide/svelte/icons/calendar-clock';
import CirclePlus from '@lucide/svelte/icons/circle-plus';
import Command from '@lucide/svelte/icons/command';
import Container from '@lucide/svelte/icons/container';
import Feather from '@lucide/svelte/icons/feather';
import FolderKanban from '@lucide/svelte/icons/folder-kanban';
import GitBranch from '@lucide/svelte/icons/git-branch';
import GitMerge from '@lucide/svelte/icons/git-merge';
import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
import LayoutTemplate from '@lucide/svelte/icons/layout-template';
import LibraryBig from '@lucide/svelte/icons/library-big';
import Link from '@lucide/svelte/icons/link';
import ListChecks from '@lucide/svelte/icons/list-checks';
import ListOrdered from '@lucide/svelte/icons/list-ordered';
import MailCheck from '@lucide/svelte/icons/mail-check';
import Maximize2 from '@lucide/svelte/icons/maximize-2';
import MousePointerClick from '@lucide/svelte/icons/mouse-pointer-click';
import Move from '@lucide/svelte/icons/move';
import Palette from '@lucide/svelte/icons/palette';
import PanelLeft from '@lucide/svelte/icons/panel-left';
import PersonWheelchairMobility from '@lucide/svelte/icons/person-wheelchair-mobility';
import Route from '@lucide/svelte/icons/route';
import ScrollText from '@lucide/svelte/icons/scroll-text';
import Search from '@lucide/svelte/icons/search';
import Server from '@lucide/svelte/icons/server';
import ShieldCheck from '@lucide/svelte/icons/shield-check';
import Smartphone from '@lucide/svelte/icons/smartphone';
import SmilePlus from '@lucide/svelte/icons/smile-plus';
import Sparkles from '@lucide/svelte/icons/sparkles';
import Split from '@lucide/svelte/icons/split';
import Store from '@lucide/svelte/icons/store';
import Tags from '@lucide/svelte/icons/tags';
import TextSearch from '@lucide/svelte/icons/text-search';
import UserPlus from '@lucide/svelte/icons/user-plus';
import Workflow from '@lucide/svelte/icons/workflow';
import { Permission } from '@platform/authz';
import type { LucideIcon } from '@scylla/ui';

/**
 * The version of the flag of the What's new dialog: bump it to open the dialog at the next launch.
 * A small release keeps the flag of the last announced one, so the dialog does not open again.
 */
export const ANNOUNCED_VERSION = '0.8.3';

/** The versions that announced a highlight: the version of its "seen" flag. */
export const HIGHLIGHT_VERSIONS = ['0.7.0', '0.7.2', '0.7.3', '0.8.0', '0.8.3'] as const;
export type HighlightVersion = (typeof HIGHLIGHT_VERSIONS)[number];

/** What the link of a highlight does: opens a page, or runs an action. */
export type HighlightTarget =
  | {
      kind: 'page';
      /** A path in the active workspace, with or without the first slash. */
      url: string;
      /** The user who lacks it does not see the link: the page would refuse them. */
      permission?: Permission;
    }
  /** The first page of the administration that the person may open: only for its admins. */
  | { kind: 'admin' }
  | { kind: 'action'; id: 'open-command-bar' | 'start-search-tour' | 'new-pipeline' };

export interface ReleaseHighlight {
  /** Also the key of its "seen" flag in `localStorage`. */
  id: string;
  /** Never change it: the people who saw the highlight keep their flag. */
  since: HighlightVersion;
  title: MessageDescriptor;
  description: MessageDescriptor;
  icon: LucideIcon;
  /** The sidebar entry that shows a "New" badge until the user opens it. */
  navUrl?: string;
  /** The link of the card. A highlight with no link has none. */
  cta?: { label: MessageDescriptor; target: HighlightTarget };
}

export type ChangeKind = 'added' | 'changed' | 'fixed';

export interface ReleaseChange {
  kind: ChangeKind;
  text: MessageDescriptor;
}

/** The changes of one part of the app, under its name. */
export interface ReleaseChangeGroup {
  area: MessageDescriptor;
  changes: readonly ReleaseChange[];
}

export interface ReleaseNote {
  version: string;
  /** The day of the release: `YYYY-MM-DD`. */
  date: string;
  title: MessageDescriptor;
  summary: MessageDescriptor;
  /** The first version of a line. */
  major?: boolean;
  highlights: readonly ReleaseHighlight[];
  groups: readonly ReleaseChangeGroup[];
}

const area = {
  pipelines: msg({ context: 'release-notes', message: 'Pipelines' }),
  administration: msg({ context: 'release-notes', message: 'Administration' }),
  runners: msg({ context: 'release-notes', message: 'Runners' }),
  libraryAndMembers: msg({ context: 'release-notes', message: 'Library and members' }),
  projects: msg({ context: 'release-notes', message: 'Projects' }),
  iconsAndAvatars: msg({ context: 'release-notes', message: 'Icons and avatars' }),
  interface: msg({ context: 'release-notes', message: 'Interface' }),
  pipelinesAndTriggers: msg({ context: 'release-notes', message: 'Pipelines and triggers' }),
  jobsAndLogs: msg({ context: 'release-notes', message: 'Jobs and logs' }),
  accounts: msg({ context: 'release-notes', message: 'Accounts' }),
  gitProviders: msg({ context: 'release-notes', message: 'GitHub and GitLab' }),
  accessAndAccounts: msg({ context: 'release-notes', message: 'Access and accounts' }),
  help: msg({ context: 'release-notes', message: 'Help' }),
  selfHosting: msg({ context: 'release-notes', message: 'Self-hosting' }),
  navigation: msg({ context: 'release-notes', message: 'Navigation' }),
  accessibility: msg({ context: 'release-notes', message: 'Accessibility' }),
  dashboard: msg({ context: 'release-notes', message: 'Dashboard' }),
  phone: msg({ context: 'release-notes', message: 'On a phone' }),
};

const minorFixes = msg`Minor fixes and improvements`;

const cta = {
  inbox: msg`Open the inbox`,
  projects: msg`Open the projects`,
  runners: msg`Open the runners`,
  commandBar: msg`Open the command bar`,
  dashboard: msg`Open the dashboard`,
};

const target = {
  inbox: { kind: 'page', url: 'notifications' },
  projects: { kind: 'page', url: 'projects', permission: Permission.READ_WORKSPACE },
  runners: { kind: 'page', url: 'runners', permission: Permission.LIST_APPS_BY_WORKSPACE },
  profile: { kind: 'page', url: 'account/profile' },
  commandBar: { kind: 'action', id: 'open-command-bar' },
  dashboard: { kind: 'page', url: 'dashboard', permission: Permission.READ_WORKSPACE },
} satisfies Record<string, HighlightTarget>;

/** The notes of each version, the newest first. The first one is the latest version. */
export const RELEASE_NOTES: readonly ReleaseNote[] = [
  {
    version: '0.8.7',
    date: '2026-12-26',
    title: minorFixes,
    summary: msg`Your account is now better protected at sign-in.`,
    highlights: [
      {
        id: 'stricter-sign-in',
        since: '0.8.3',
        icon: ShieldCheck,
        title: msg`A better protected account`,
        description: msg`The check of your password at sign-in now follows stricter rules. Nothing changes in the way you sign in.`,
      },
    ],
    groups: [
      {
        area: area.accounts,
        changes: [
          {
            kind: 'changed',
            text: msg`Signing in with a password now follows stricter rules, to better protect your account.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.8.6',
    date: '2026-12-25',
    title: minorFixes,
    summary: msg`When a sign-in is refused, the page now says what to do next.`,
    highlights: [
      {
        id: 'sign-in-next-step',
        since: '0.8.3',
        icon: MailCheck,
        title: msg`The next step, on the sign-in page`,
        description: msg`After a refused sign-in, the page says what to do. For a new account, one button sends you a new confirmation link.`,
      },
    ],
    groups: [
      {
        area: area.accounts,
        changes: [
          {
            kind: 'added',
            text: msg`After a refused sign-in, “Send me a new link” sends the confirmation link of a new account again.`,
          },
          {
            kind: 'changed',
            text: msg`Your personal workspace is now created when you confirm your email address.`,
          },
        ],
      },
      {
        area: area.gitProviders,
        changes: [
          {
            kind: 'added',
            text: msg`A notification asks the owners and the admins to connect a GitHub account again when Scylla could not confirm who has access to some linked repositories. It gives the deadline.`,
          },
          {
            kind: 'changed',
            text: msg`The pushes and the tags of a repository now start their pipelines in order, even when GitHub takes time to answer.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.8.5',
    date: '2026-12-25',
    title: minorFixes,
    summary: msg`Signing in takes one step less: your email address is already filled in.`,
    highlights: [
      {
        id: 'prefilled-sign-in',
        since: '0.8.3',
        icon: MailCheck,
        title: msg`Your email, already filled in`,
        description: msg`After you confirm your account or reset your password, the sign-in page opens with your email address. You only type your password.`,
      },
    ],
    groups: [
      {
        area: area.accounts,
        changes: [
          {
            kind: 'changed',
            text: msg`The sign-in page now opens with your email address after the confirmation of your account, a password reset, a sign-up or the request of a new link.`,
          },
          {
            kind: 'added',
            text: msg`“Not you?”, next to the email address, empties the form to sign in with another account.`,
          },
          {
            kind: 'changed',
            text: msg`After a wrong password, the cursor goes back to the password field.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.8.4',
    date: '2026-12-25',
    title: minorFixes,
    summary: msg`The repositories of a connected GitHub account now follow your access on GitHub.`,
    highlights: [
      {
        id: 'repositories-follow-access',
        since: '0.8.3',
        icon: GitBranch,
        title: msg`Your repositories, your access`,
        description: msg`Connect a GitHub account: Scylla shows the repositories that you can access there, and no others. If a repository is missing, connect the account again.`,
        cta: {
          label: msg`Open the integrations`,
          target: {
            kind: 'page',
            url: 'settings/integrations',
            permission: Permission.VIEW_INTEGRATIONS,
          },
        },
      },
    ],
    groups: [
      {
        area: area.gitProviders,
        changes: [
          {
            kind: 'changed',
            text: msg`Scylla now shows the repositories that the person who connected the account can access on GitHub, and checks this access before each checkout.`,
          },
          {
            kind: 'changed',
            text: msg`An account connected before this version keeps its links and its jobs, but its list shows only the linked repositories. To see the others again, connect the account again in Integrations.`,
          },
          {
            kind: 'fixed',
            text: msg`The page of a project now says how to repair a link that lost its repository.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.8.3',
    date: '2026-12-25',
    title: msg`Forms, dashboard and phone`,
    summary: msg`Forms guide you to the end, the dashboard stays readable at every size, and Scylla is now comfortable to use on a phone.`,
    highlights: [
      {
        id: 'guided-forms',
        since: '0.8.3',
        icon: ListChecks,
        title: msg`Forms that guide you`,
        description: msg`The main button is always active: a click shows what is missing and takes you to the right field.`,
      },
      {
        id: 'add-from-anywhere',
        since: '0.8.3',
        icon: CirclePlus,
        title: msg`Add, from anywhere`,
        description: msg`A “+” in the sidebar and a row at the end of each list open the form directly.`,
      },
      {
        id: 'dashboard-every-size',
        since: '0.8.3',
        icon: LayoutDashboard,
        title: msg`A dashboard you can read at every size`,
        description: msg`Each widget adapts to its place, and keeps its last data when a refresh fails.`,
        cta: { label: cta.dashboard, target: target.dashboard },
      },
      {
        id: 'phone-cards',
        since: '0.8.3',
        icon: Smartphone,
        title: msg`Scylla on a phone`,
        description: msg`Members, roles, apps and runners now show as cards, and no page scrolls sideways any more.`,
      },
      {
        id: 'unsaved-work',
        since: '0.8.3',
        icon: ShieldCheck,
        title: msg`Your work stays safe`,
        description: msg`Changing workspace or signing out now asks first when some changes are not saved.`,
      },
      {
        id: 'clear-focus',
        since: '0.8.3',
        icon: PersonWheelchairMobility,
        title: msg`Even stronger accessibility`,
        description: msg`A clearly visible focus, statuses with more contrast, and animations that follow the settings of your device.`,
      },
    ],
    groups: [
      {
        area: area.interface,
        changes: [
          {
            kind: 'changed',
            text: msg`The main button of a form is always active. On a click, each field to fix says so, and the page goes to the first one.`,
          },
          {
            kind: 'changed',
            text: msg`A name that already exists shows under its field, and the dialog keeps what you typed.`,
          },
          {
            kind: 'changed',
            text: msg`A dialog closes with Escape or a click outside only while it is empty: what you type is no longer lost by mistake.`,
          },
          {
            kind: 'changed',
            text: msg`Every page has the same header, with its main action in the same place.`,
          },
          {
            kind: 'changed',
            text: msg`Messages, errors and confirmations are clearer: they say what happened, what will change and what you can do next.`,
          },
          {
            kind: 'added',
            text: msg`A name that is cut shows whole when you point at it, tap it or reach it with the keyboard.`,
          },
          {
            kind: 'changed',
            text: msg`With no network, a page says so, then loads as soon as the connection is back.`,
          },
          {
            kind: 'changed',
            text: msg`When a refresh fails, the page keeps what it shows and offers to try again.`,
          },
        ],
      },
      {
        area: area.navigation,
        changes: [
          {
            kind: 'added',
            text: msg`In the sidebar, Members, Roles, Runners, Apps, Pipelines and Secrets have a “+” that opens the form of a new item.`,
          },
          {
            kind: 'added',
            text: msg`Every list ends with a row to add an item. If you cannot, an empty list says who to ask.`,
          },
          {
            kind: 'added',
            text: msg`The command bar can add a user, a personal token, a project group or a dashboard, and connect GitHub.`,
          },
          {
            kind: 'fixed',
            text: msg`The name of a project shows in the breadcrumb and the sidebar as soon as it opens.`,
          },
        ],
      },
      {
        area: area.dashboard,
        changes: [
          {
            kind: 'changed',
            text: msg`A small widget shows less information, but nothing is cut any more.`,
          },
          {
            kind: 'changed',
            text: msg`When a widget cannot refresh, it keeps its last data and says so.`,
          },
          {
            kind: 'changed',
            text: msg`A new dashboard opens in edit mode, with the panel to add widgets.`,
          },
        ],
      },
      {
        area: area.pipelinesAndTriggers,
        changes: [
          {
            kind: 'fixed',
            text: msg`A branch, a tag or a condition typed without Enter is no longer lost when you create a trigger. Before, such a push trigger started on every branch.`,
          },
          {
            kind: 'fixed',
            text: msg`A step with no script or no command is reported before saving, in your language.`,
          },
        ],
      },
      {
        area: area.jobsAndLogs,
        changes: [
          {
            kind: 'added',
            text: msg`A log that does not load has a “Try again” button, and a live log that stops can be read again without losing its lines.`,
          },
          {
            kind: 'changed',
            text: msg`Durations and ages are written the same way on every page.`,
          },
        ],
      },
      {
        area: area.runners,
        changes: [
          {
            kind: 'fixed',
            text: msg`When the figures of a runner do not load, its page says so instead of showing “0 jobs”.`,
          },
        ],
      },
      {
        area: area.accessAndAccounts,
        changes: [
          {
            kind: 'added',
            text: msg`The sign-up page offers the same providers as the sign-in page, GitHub for example.`,
          },
          {
            kind: 'fixed',
            text: msg`Signing up from an invitation signs you in and opens the right workspace.`,
          },
          {
            kind: 'fixed',
            text: msg`A short network failure no longer hides the pages you have access to.`,
          },
        ],
      },
      {
        area: area.administration,
        changes: [
          {
            kind: 'added',
            text: msg`An admin creates a workspace directly from the Workspaces page of the administration.`,
          },
        ],
      },
      {
        area: area.phone,
        changes: [
          {
            kind: 'changed',
            text: msg`Members, roles, apps, runners, tokens and keys show as cards, on a tablet too.`,
          },
          {
            kind: 'changed',
            text: msg`Tabs and filters scroll on one line, and messages show at the top, away from the buttons.`,
          },
          {
            kind: 'fixed',
            text: msg`No page scrolls sideways any more, even with a very long name.`,
          },
        ],
      },
      {
        area: area.accessibility,
        changes: [
          {
            kind: 'changed',
            text: msg`Keyboard focus shows as one solid ring on every button and every link.`,
          },
          {
            kind: 'changed',
            text: msg`Status texts have more contrast, and the smallest texts are larger.`,
          },
          {
            kind: 'fixed',
            text: msg`With reduced motion, nothing turns, slides or jumps any more.`,
          },
          {
            kind: 'fixed',
            text: msg`Focus no longer goes back to the top of the page after a delete or a confirmation.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.8.2',
    date: '2026-12-23',
    title: minorFixes,
    summary: msg`A right click on a row now opens its actions. Every list works the same way, a scheduled trigger keeps its hour, and a page that does not load says so and offers to try again.`,
    highlights: [
      {
        id: 'context-menu',
        since: '0.8.0',
        icon: MousePointerClick,
        title: msg`Right click on any row`,
        description: msg`Pipelines, jobs, triggers, secrets, members, apps, runners, projects: a right click opens the menu of the row. On the keyboard, use Shift+F10 or the Menu key.`,
        cta: { label: cta.projects, target: target.projects },
      },
      {
        id: 'row-actions',
        since: '0.8.0',
        icon: ListOrdered,
        title: msg`Actions in the same place`,
        description: msg`In every list, a row shows its main action, then a menu with the others. The rows have the same height, and a narrow window shows cards.`,
      },
      {
        id: 'clear-load-errors',
        since: '0.8.0',
        icon: Sparkles,
        title: msg`Errors that say what happened`,
        description: msg`A list that does not load no longer looks empty: the page says so and offers to try again. What is already on the screen stays there.`,
      },
    ],
    groups: [
      {
        area: area.pipelinesAndTriggers,
        changes: [
          {
            kind: 'fixed',
            text: msg`Saving a scheduled trigger no longer moves its hour. An hour that already moved is not corrected: check your scheduled triggers, and set the hour again if needed.`,
          },
          {
            kind: 'changed',
            text: msg`In the list of pipelines, Run stays on the row, and Edit, Duplicate, View Jobs and Triggers move to its menu.`,
          },
          {
            kind: 'changed',
            text: msg`In the list of jobs, the duration is under the creation time, and long statuses show in full.`,
          },
        ],
      },
      {
        area: area.interface,
        changes: [
          {
            kind: 'added',
            text: msg`A right click on a row, or Shift+F10, opens the menu of its actions, with Copy ID.`,
          },
          {
            kind: 'changed',
            text: msg`Every search field looks the same, in the dialogs and the menus too: Escape empties it first, then closes the window.`,
          },
          {
            kind: 'fixed',
            text: msg`A selection ends with its list: Delete no longer acts on items that are not on the screen, and its confirmation says how many items it deletes.`,
          },
          {
            kind: 'fixed',
            text: msg`Dialogs keep one size while their content loads, and long names no longer push their buttons out.`,
          },
          {
            kind: 'fixed',
            text: msg`Focus rings and shadows are no longer cut at the edge of a list, a card or a menu.`,
          },
        ],
      },
      {
        area: area.accessAndAccounts,
        changes: [
          {
            kind: 'changed',
            text: msg`Scylla asks for a confirmation before it revokes an invitation.`,
          },
          {
            kind: 'fixed',
            text: msg`“Add members” now names the role chosen on a project and counts the right permissions.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.8.1',
    date: '2026-12-22',
    title: minorFixes,
    summary: msg`The Docker command of a new runner now keeps the key of the runner across updates. Every list gets the same search field, and keyboard focus always stays in view.`,
    highlights: [
      {
        id: 'runner-docker-volume',
        since: '0.8.0',
        icon: Container,
        title: msg`A Docker runner that survives its updates`,
        description: msg`The Docker command of “Add a runner” now stores the key of the runner in its volume: a new container reconnects by itself.`,
        cta: { label: cta.runners, target: target.runners },
      },
      {
        id: 'list-search-field',
        since: '0.8.0',
        icon: Search,
        title: msg`One search field for every list`,
        description: msg`Projects, runners, members, roles, the library: each list now has the same field, in the same place. Press / to go to it and Escape to clear it.`,
        cta: { label: cta.projects, target: target.projects },
      },
      {
        id: 'focus-in-view',
        since: '0.8.0',
        icon: PersonWheelchairMobility,
        title: msg`Keyboard focus stays in view`,
        description: msg`With Tab or the arrow keys, a control that a list or a dialog cuts at its edge now comes whole into view, with its focus ring.`,
      },
    ],
    groups: [
      {
        area: area.runners,
        changes: [
          {
            kind: 'fixed',
            text: msg`The Docker commands of “Add a runner” now mount the volume on /var/lib/scylla-agent, where the image keeps the key of the runner. A runner started with a command of 0.8.0 needs a new join code when its container is replaced.`,
          },
        ],
      },
      {
        area: area.interface,
        changes: [
          {
            kind: 'changed',
            text: msg`Every list has the same search field, first in its toolbar: press / to go to it, Escape or the clear button to empty it.`,
          },
          {
            kind: 'changed',
            text: msg`In Members and Users, a search with no match keeps the table and offers to clear the search.`,
          },
          {
            kind: 'fixed',
            text: msg`Under a list, the Previous and Next buttons and the “Rows per page” picker no longer move from one page to the next.`,
          },
          {
            kind: 'fixed',
            text: msg`On a phone, the projects page and the jobs page of a pipeline no longer scroll sideways.`,
          },
        ],
      },
      {
        area: area.accessibility,
        changes: [
          {
            kind: 'fixed',
            text: msg`With the keyboard, a control that a list, a table or a dialog cuts at its edge comes whole into view, with its focus ring. A click moves nothing.`,
          },
          {
            kind: 'fixed',
            text: msg`The “People” field of “Add members” shows its focus ring.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.8.0',
    date: '2026-12-22',
    title: msg`Runners, navigation and polish`,
    summary: msg`Agents become runners, with a library to build your own. Navigation gets a full breadcrumb, and the whole interface has been polished, from loading pages to dialogs.`,
    major: true,
    highlights: [
      {
        id: 'runners-everywhere',
        since: '0.8.0',
        icon: Server,
        title: msg`Agents become runners`,
        description: msg`The app, the commands and the Docker image now all say runner: scylla-runner. Your installs, your variables and your old links keep working.`,
        cta: { label: cta.runners, target: target.runners },
      },
      {
        id: 'runner-sdk',
        since: '0.8.0',
        icon: Blocks,
        title: msg`Build your own runner`,
        description: msg`The scylla-runner-sdk library lets you write a runner in Rust, with hooks before and after each job. Its page shows its program, its version and the labels it suggests.`,
      },
      {
        id: 'full-breadcrumb',
        since: '0.8.0',
        icon: Route,
        title: msg`A breadcrumb that shows the way`,
        description: msg`The top bar now shows the full path: section, project, pipeline, job. Each level is a link, and a path that is too long folds into a menu.`,
      },
      {
        id: 'lighter-navigation',
        since: '0.8.0',
        icon: PanelLeft,
        title: msg`A lighter navigation`,
        description: msg`The logo moves into the sidebar and the band at the top is gone. Labels come in one after the other when the sidebar opens, and each project has a way back to All projects.`,
        cta: { label: cta.projects, target: target.projects },
      },
      {
        id: 'smooth-loading',
        since: '0.8.0',
        icon: Sparkles,
        title: msg`Pages that load without a jolt`,
        description: msg`A page that loads already has the shape of the page to come. An empty list offers its first action, and an error always offers Try again.`,
      },
      {
        id: 'accessibility-pass',
        since: '0.8.0',
        icon: PersonWheelchairMobility,
        title: msg`Stronger accessibility`,
        description: msg`Buttons reach the RGAA contrast thresholds, forms tell which fields are required, and the focus ring always shows whole.`,
      },
    ],
    groups: [
      {
        area: area.runners,
        changes: [
          {
            kind: 'changed',
            text: msg`Agents are now runners in the app, the commands and the Docker image (scylla-runner). The old names, the old URLs and the installs in place keep working.`,
          },
          {
            kind: 'added',
            text: msg`The scylla-runner-sdk library: write a runner of your own in Rust, with hooks before and after each job and each node.`,
          },
          {
            kind: 'added',
            text: msg`The page of a runner shows its program and its version.`,
          },
          {
            kind: 'added',
            text: msg`A runner can suggest labels. An admin adds one in one click; until then, a suggested label places no job.`,
          },
          {
            kind: 'added',
            text: msg`A job shows the lines of the hooks of its runner in a step of their own.`,
          },
        ],
      },
      {
        area: area.navigation,
        changes: [
          {
            kind: 'changed',
            text: msg`The logo is in the sidebar, and the band at the top of the window is gone.`,
          },
          {
            kind: 'added',
            text: msg`The breadcrumb shows the full path of the page, and each level is a link.`,
          },
          {
            kind: 'added',
            text: msg`A path that is too long folds into a "…" button that opens the hidden levels.`,
          },
          {
            kind: 'added',
            text: msg`In a project, a row All projects goes back to the list.`,
          },
          {
            kind: 'added',
            text: msg`The instance administration has its breadcrumb too.`,
          },
          {
            kind: 'changed',
            text: msg`The labels of the sidebar come in one after the other when it opens.`,
          },
        ],
      },
      {
        area: area.interface,
        changes: [
          {
            kind: 'changed',
            text: msg`A page that loads has the shape of the page to come: the frame of its table, its header and its cards.`,
          },
          {
            kind: 'changed',
            text: msg`Each empty list shows the same empty state, with the action that adds the first item.`,
          },
          {
            kind: 'changed',
            text: msg`A search with no match keeps the table and offers Clear filters.`,
          },
          {
            kind: 'changed',
            text: msg`A page, a section or a card that cannot load offers Try again, and the error stays in place during the new try.`,
          },
          {
            kind: 'changed',
            text: msg`The dialogs share one scale of widths and one row of buttons. On a phone, a dialog is a card with a margin on each side.`,
          },
          {
            kind: 'changed',
            text: msg`A dialog with steps keeps its height from one step to the next, and its buttons stay in place.`,
          },
          {
            kind: 'changed',
            text: msg`A dialog that shows a token no longer closes on a stray key or a click outside.`,
          },
          {
            kind: 'fixed',
            text: msg`In a long dialog, the field you type in no longer hides under the buttons.`,
          },
          {
            kind: 'fixed',
            text: msg`The toolbars of the list pages wrap on a narrow screen instead of overlapping.`,
          },
        ],
      },
      {
        area: area.accessibility,
        changes: [
          {
            kind: 'fixed',
            text: msg`The contrast of the buttons reaches the RGAA thresholds in the two themes.`,
          },
          {
            kind: 'fixed',
            text: msg`A form tells which fields are required, and a screen reader announces them.`,
          },
          {
            kind: 'fixed',
            text: msg`The focus ring of a control always shows whole, also when the keyboard scrolls it into view.`,
          },
        ],
      },
      {
        area: area.pipelines,
        changes: [
          {
            kind: 'added',
            text: msg`Rows per page under the list of the pipelines: Auto, 10, 25, 50 or 100.`,
          },
          {
            kind: 'changed',
            text: msg`A container node can no longer set a variable that the container runtime reads on the host, such as PATH, a proxy or DOCKER_*. A pipeline that sets one must change.`,
          },
          {
            kind: 'fixed',
            text: msg`The push of an annotated tag starts its run on the commit of the tag.`,
          },
        ],
      },
      {
        area: area.selfHosting,
        changes: [
          {
            kind: 'changed',
            text: msg`The image of the runner is now ghcr.io/scylla-ops/scylla-runner. install.sh --update replaces an old install, which stays joined to the server.`,
          },
          {
            kind: 'changed',
            text: msg`The upgrade from 0.7.7 keeps your data, and the runners of 0.7.7 keep working.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.7.7',
    date: '2026-12-07',
    title: minorFixes,
    summary: msg`A node dropped on the canvas no longer covers the node below it, and the Community server now has a public Docker image.`,
    highlights: [
      {
        id: 'drop-real-size',
        since: '0.7.3',
        icon: Move,
        title: msg`Every node in its place`,
        description: msg`A node with variables, ports or a detached row is taller. Once dropped, it now moves to the nearest free spot for its real size.`,
      },
      {
        id: 'community-image',
        since: '0.7.3',
        icon: Container,
        title: msg`The Community server as a Docker image`,
        description: msg`Run the Community server with its public image, for amd64 and arm64, and the compose file of its repository.`,
      },
    ],
    groups: [
      {
        area: area.pipelines,
        changes: [
          {
            kind: 'fixed',
            text: msg`A taller node (variables, ports or a detached row) dropped on the canvas no longer covers the node below it.`,
          },
        ],
      },
      {
        area: area.selfHosting,
        changes: [
          {
            kind: 'added',
            text: msg`A public Docker image of the Community server, for amd64 and arm64: ghcr.io/scylla-ops/scylla-ce.`,
          },
          {
            kind: 'added',
            text: msg`A compose file that runs the server with its database, SpiceDB and a daily backup.`,
          },
          {
            kind: 'fixed',
            text: msg`scylla-ce --version now gives the name of the server.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.7.6',
    date: '2026-12-02',
    title: minorFixes,
    summary: msg`A release notes page in Help, and a What's new dialog that shows only the highlights of the latest version.`,
    highlights: [
      {
        id: 'release-notes-page',
        since: '0.7.3',
        icon: ScrollText,
        title: msg`The release notes page`,
        description: msg`Help now lists the changes of each version. Filter them by type, search in them and copy the link of a version.`,
        cta: {
          label: msg`Open the release notes`,
          target: { kind: 'page', url: 'help/changelog' },
        },
      },
      {
        id: 'whats-new-latest',
        since: '0.7.3',
        icon: Sparkles,
        title: msg`A shorter What's new`,
        description: msg`The dialog now shows only the highlights of the latest version, with a link to all the release notes.`,
      },
    ],
    groups: [
      {
        area: area.help,
        changes: [
          {
            kind: 'added',
            text: msg`A Release notes page in Help: the highlights of each version, then its new features, improvements and fixes.`,
          },
          {
            kind: 'added',
            text: msg`A filter by type of change, a search in the notes and a link to copy for each version.`,
          },
          {
            kind: 'added',
            text: msg`Each version is in the command palette.`,
          },
          {
            kind: 'changed',
            text: msg`The What's new dialog shows only the highlights of the latest version, with a link to the release notes page.`,
          },
        ],
      },
      {
        area: area.runners,
        changes: [
          {
            kind: 'fixed',
            text: msg`A runner behind a proxy no longer drops its connection every 30 minutes.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.7.5',
    date: '2026-12-02',
    title: minorFixes,
    summary: msg`Your waiting queues stay under control, cron triggers no longer pile up and the administration takes the full width.`,
    highlights: [
      {
        id: 'pending-job-limit',
        since: '0.7.3',
        icon: ListOrdered,
        title: msg`Waiting queues under control`,
        description: msg`A pipeline now keeps at most 30 waiting jobs. Past that, Scylla cancels the oldest ones and tells you.`,
        cta: { label: cta.inbox, target: target.inbox },
      },
      {
        id: 'cron-skip',
        since: '0.7.3',
        icon: CalendarClock,
        title: msg`A cron that no longer piles up`,
        description: msg`If the previous run still waits, the next fire is skipped, with its reason in your language.`,
      },
      {
        id: 'admin-full-width',
        since: '0.7.3',
        icon: Maximize2,
        title: msg`The administration at full width`,
        description: msg`The administration pages of the server now use the full width of the screen.`,
        cta: { label: msg`Open the administration`, target: { kind: 'admin' } },
      },
    ],
    groups: [
      {
        area: area.pipelines,
        changes: [
          {
            kind: 'added',
            text: msg`A queue of 30 jobs at most for each pipeline: the oldest ones are cancelled.`,
          },
          {
            kind: 'added',
            text: msg`A notification tells you when the queue of a pipeline is full, at most once an hour.`,
          },
          {
            kind: 'changed',
            text: msg`A skipped cron fire shows as such, with its reason, in the list of triggers.`,
          },
          {
            kind: 'changed',
            text: msg`The panel of the pipeline and the Schedules widget also show the skipped fires.`,
          },
        ],
      },
      {
        area: area.administration,
        changes: [
          {
            kind: 'changed',
            text: msg`The administration pages take the full width of the screen.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.7.4',
    date: '2026-11-30',
    title: minorFixes,
    summary: msg`Pipeline templates to start fast, simpler invitations and avatars that render better.`,
    highlights: [
      {
        id: 'pipeline-templates',
        since: '0.7.3',
        icon: LayoutTemplate,
        title: msg`Pipeline templates`,
        description: msg`Tests at each push, a Docker image or a deploy: start from a template with its steps, its variables and its secrets.`,
        cta: { label: msg`Create a pipeline`, target: { kind: 'action', id: 'new-pipeline' } },
      },
      {
        id: 'easier-invitations',
        since: '0.7.3',
        icon: UserPlus,
        title: msg`Simpler invitations`,
        description: msg`Type an email address and invite at once: Enter, a comma, a space or a paste creates the invitation.`,
        cta: {
          label: msg`Add members`,
          target: {
            kind: 'page',
            url: 'access/members',
            permission: Permission.LIST_WORKSPACE_MEMBERS,
          },
        },
      },
      {
        id: 'better-avatars',
        since: '0.7.3',
        icon: SmilePlus,
        title: msg`Avatars that render better`,
        description: msg`Straight shapes keep their gradient, and a rotated or smaller avatar now fills its corners.`,
        cta: { label: msg`Edit my avatar`, target: target.profile },
      },
    ],
    groups: [
      {
        area: area.pipelines,
        changes: [
          {
            kind: 'added',
            text: msg`The Tests, Docker image and Deploy templates in New pipeline and in the command bar.`,
          },
          {
            kind: 'added',
            text: msg`The Tests template opens the form of its push trigger at once.`,
          },
          {
            kind: 'fixed',
            text: msg`A node dropped on the canvas goes to the nearest free place, over no other node.`,
          },
          {
            kind: 'fixed',
            text: msg`The breadcrumb shows the new name of a renamed pipeline at once.`,
          },
        ],
      },
      {
        area: area.runners,
        changes: [
          {
            kind: 'added',
            text: msg`Deleting a runner shows the command that removes it from its machine, to copy in one click.`,
          },
          {
            kind: 'changed',
            text: msg`The Linux install tells that the script adds its user to the docker group.`,
          },
        ],
      },
      {
        area: area.libraryAndMembers,
        changes: [
          {
            kind: 'added',
            text: msg`An empty library offers to open a pipeline, and an empty Marketplace leads to the marketplace.`,
          },
          {
            kind: 'fixed',
            text: msg`The Add members window takes a typed address with no wait.`,
          },
          {
            kind: 'fixed',
            text: msg`Rotated or smaller glyph avatars fill their corners.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.7.3',
    date: '2026-11-27',
    title: msg`Projects, icons and avatars`,
    summary: msg`A new Projects page, an icon for each thing, a command bar that finds everything and a smoother interface.`,
    highlights: [
      {
        id: 'projects-page',
        since: '0.7.3',
        icon: FolderKanban,
        title: msg`A new Projects page`,
        description: msg`Your projects as cards with their pipelines, in colored groups, pinned and put in order with drag and drop.`,
        navUrl: 'projects',
        cta: { label: cta.projects, target: target.projects },
      },
      {
        id: 'custom-icons',
        since: '0.7.3',
        icon: Sparkles,
        title: msg`Make Scylla yours`,
        description: msg`A colored glyph or your own image for your projects, workspaces, runners and apps, and a photo or an avatar for you.`,
        cta: { label: msg`Edit my profile`, target: target.profile },
      },
      {
        id: 'command-bar-more',
        since: '0.7.3',
        icon: TextSearch,
        title: msg`Ctrl K finds even more`,
        description: msg`Groups, dashboards, fragments, jobs, triggers, secrets and members: you find them all from the keyboard.`,
        cta: { label: cta.commandBar, target: target.commandBar },
      },
      {
        id: 'smooth-ui',
        since: '0.7.3',
        icon: Feather,
        title: msg`A smoother interface`,
        description: msg`Windows, tabs and sections open smoothly, and nothing jumps under your click anymore.`,
      },
    ],
    groups: [
      {
        area: area.projects,
        changes: [
          {
            kind: 'added',
            text: msg`Colored groups, pins and your own order, to change with drag and drop.`,
          },
          {
            kind: 'added',
            text: msg`Four displays for each section: cards, compact cards, list or tiles.`,
          },
          {
            kind: 'added',
            text: msg`A search, the All, Failing and Running filters, and a sort, kept in the URL.`,
          },
        ],
      },
      {
        area: area.iconsAndAvatars,
        changes: [
          {
            kind: 'added',
            text: msg`An icon for each project, workspace, runner and app: a glyph or an image.`,
          },
          {
            kind: 'added',
            text: msg`A profile photo, imported from GitHub in one click, or a glyph avatar that you design.`,
          },
        ],
      },
      {
        area: area.administration,
        changes: [
          {
            kind: 'added',
            text: msg`A Mail page sets the SMTP relay with no restart, with a test mail.`,
          },
          {
            kind: 'added',
            text: msg`Administration › Workspaces lists all the workspaces of the instance.`,
          },
        ],
      },
      {
        area: area.interface,
        changes: [
          {
            kind: 'changed',
            text: msg`Windows, tabs, lists and sections move smoothly; Scylla follows your system setting.`,
          },
          {
            kind: 'changed',
            text: msg`The page of a runner has five tabs: Overview, Jobs, Activity, Settings and Machine.`,
          },
          { kind: 'added', text: msg`A button shows or hides the password that you type.` },
          {
            kind: 'fixed',
            text: msg`A job that waits for a runner shows as “pending”, no longer as “running”.`,
          },
          { kind: 'fixed', text: msg`The title line of a job wraps on a small screen.` },
        ],
      },
    ],
  },
  {
    version: '0.7.2',
    date: '2026-11-25',
    title: msg`File pipelines, triggers and logs`,
    summary: msg`Your two kinds of pipelines in one project, triggers one click away and a new log viewer.`,
    highlights: [
      {
        id: 'pipelines-together',
        since: '0.7.2',
        icon: GitMerge,
        title: msg`Scylla pipelines and file pipelines, together`,
        description: msg`They live side by side in one project, each with its badge. An admin can allow push, PR and tag.`,
        cta: { label: cta.projects, target: target.projects },
      },
      {
        id: 'start-node-triggers',
        since: '0.7.2',
        icon: Workflow,
        title: msg`Triggers from the start node`,
        description: msg`Click the start node of a pipeline to see, add and edit its triggers.`,
      },
      {
        id: 'log-viewer',
        since: '0.7.2',
        icon: ScrollText,
        title: msg`A new log viewer`,
        description: msg`Colors, search, jump to errors, link to a line, full screen and live follow.`,
      },
      {
        id: 'command-bar-search',
        since: '0.7.2',
        icon: Search,
        title: msg`A clearer command bar`,
        description: msg`Ctrl K highlights what matches your search, and a short tour shows you how to use it.`,
        cta: { label: msg`Start the tour`, target: { kind: 'action', id: 'start-search-tour' } },
      },
      {
        id: 'dashboard-links',
        since: '0.7.2',
        icon: LayoutDashboard,
        title: msg`Dashboards you can click`,
        description: msg`Click a pipeline, a run or a runner in a widget to open its page.`,
        cta: { label: cta.dashboard, target: target.dashboard },
      },
      {
        id: 'copy-link',
        since: '0.7.2',
        icon: Link,
        title: msg`Share any page`,
        description: msg`A button in the top bar copies the link of the page in one click.`,
      },
    ],
    groups: [
      {
        area: area.pipelinesAndTriggers,
        changes: [
          {
            kind: 'added',
            text: msg`The Triggers panel shows the last and the next run of each trigger.`,
          },
          {
            kind: 'fixed',
            text: msg`The editor takes a pipeline name with spaces, as the server does.`,
          },
          { kind: 'fixed', text: msg`Save no longer leaves the pipeline editor.` },
        ],
      },
      {
        area: area.jobsAndLogs,
        changes: [
          {
            kind: 'changed',
            text: msg`The log keeps the colors of the terminal; E and Shift+E go from error to error, F opens the full screen.`,
          },
          { kind: 'changed', text: msg`The text size of the log goes from 10 to 32 px.` },
        ],
      },
      {
        area: area.accounts,
        changes: [
          {
            kind: 'added',
            text: msg`“Send the link again” for an email address that is not verified yet.`,
          },
          {
            kind: 'changed',
            text: msg`The page after the sign-up repeats the address that you typed and tells you to look in your spam.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.7.1',
    date: '2026-11-24',
    // Plural in French ("de runners"), unlike the button of the editor: its own context.
    title: msg({ context: 'release-title', message: 'Runner labels' }),
    summary: msg`Choose where each pipeline runs, and know why a job waits.`,
    highlights: [
      {
        id: 'agent-labels',
        since: '0.7.2',
        icon: Tags,
        title: msg`Labels for your runners`,
        description: msg`Label your runners and choose where each pipeline runs. A waiting job now tells you why.`,
        cta: { label: cta.runners, target: target.runners },
      },
    ],
    groups: [
      {
        area: area.runners,
        changes: [
          {
            kind: 'added',
            text: msg`Automatic labels (system, architecture, container) and the labels of your admins.`,
          },
          {
            kind: 'added',
            text: msg`The Runner labels button of the editor chooses the runners of a pipeline.`,
          },
        ],
      },
      {
        area: area.interface,
        changes: [
          { kind: 'fixed', text: msg`The pipeline editor works on a phone and on a tablet.` },
          {
            kind: 'fixed',
            text: msg`One “Service unavailable” banner only, and the page loads again as soon as the server answers.`,
          },
          {
            kind: 'fixed',
            text: msg`The deletion of an account with no password no longer asks for a password.`,
          },
        ],
      },
    ],
  },
  {
    version: '0.7.0',
    date: '2026-11-24',
    title: msg`The new Scylla`,
    summary: msg`A new server, a new API, a new runner and a new web app. Here is what changes for you.`,
    major: true,
    highlights: [
      {
        id: 'conditional-nodes',
        since: '0.7.0',
        icon: Split,
        title: msg`Conditions in your pipelines`,
        description: msg`With the If, Switch and Merge nodes, a pipeline takes a different path based on a value or a result.`,
      },
      {
        id: 'library',
        since: '0.7.0',
        icon: LibraryBig,
        title: msg`A library of fragments`,
        description: msg`Turn a group of nodes into a fragment and use it again in all the pipelines of your workspace.`,
        navUrl: 'library',
        cta: {
          label: msg`Open the library`,
          target: {
            kind: 'page',
            url: 'library',
            permission: Permission.LIST_PIPELINES_BY_WORKSPACE,
          },
        },
      },
      {
        id: 'marketplace',
        since: '0.7.0',
        icon: Store,
        title: msg`The marketplace`,
        description: msg`Find the fragments that other teams publish: linked to follow their updates, or copied.`,
        navUrl: 'marketplace',
        cta: {
          label: msg`Open the marketplace`,
          target: {
            kind: 'page',
            url: 'marketplace',
            permission: Permission.LIST_PIPELINES_BY_WORKSPACE,
          },
        },
      },
      {
        id: 'command-bar',
        since: '0.7.0',
        icon: Command,
        title: msg`A command bar`,
        description: msg`Ctrl K finds everything, even with a typo, and acts with no need for the mouse.`,
        cta: { label: cta.commandBar, target: target.commandBar },
      },
      {
        id: 'notifications-inbox',
        since: '0.7.0',
        icon: Bell,
        title: msg`An inbox`,
        description: msg`All your notifications behind the bell: invitations in one click and failed runs.`,
        navUrl: 'notifications',
        cta: { label: cta.inbox, target: target.inbox },
      },
      {
        id: 'machines',
        since: '0.7.0',
        icon: Server,
        title: msg`Apps and runners`,
        description: msg`Connect a runner in three steps, and give your apps a token, a CI identity or a key pair.`,
        cta: { label: cta.runners, target: target.runners },
      },
      {
        id: 'git-integrations',
        since: '0.7.0',
        icon: GitBranch,
        title: msg`GitHub and GitLab`,
        description: msg`Link a repository, run a pipeline from a file of the repository and export it as TOML, YAML or JSON.`,
        cta: {
          label: msg`Open the integrations`,
          target: {
            kind: 'page',
            url: 'settings/integrations',
            permission: Permission.VIEW_INTEGRATIONS,
          },
        },
      },
      {
        id: 'new-look',
        since: '0.7.0',
        icon: Palette,
        title: msg`A new look`,
        description: msg`A double sidebar that you can resize, new colors and fonts. Your theme follows you everywhere.`,
      },
    ],
    groups: [
      {
        area: area.pipelines,
        changes: [
          {
            kind: 'added',
            text: msg`The If, Switch and Merge nodes, and an error port on each node.`,
          },
          {
            kind: 'added',
            text: msg`The place of the nodes is part of the pipeline: everyone sees the same canvas.`,
          },
          {
            kind: 'added',
            text: msg`The export of a pipeline as TOML, YAML or JSON, to copy or to download.`,
          },
        ],
      },
      {
        area: area.gitProviders,
        changes: [
          {
            kind: 'added',
            text: msg`An Integrations page to connect GitHub, with the Scylla app, or GitLab.com.`,
          },
          {
            kind: 'added',
            text: msg`The Push, Pull request and Tag triggers, and conditions on the webhooks.`,
          },
          {
            kind: 'added',
            text: msg`Block the merge of a pull request until a pipeline passes.`,
          },
        ],
      },
      {
        area: area.accessAndAccounts,
        changes: [
          {
            kind: 'added',
            text: msg`Custom roles, with a tab for each level and “Copy from a role”.`,
          },
          {
            kind: 'added',
            text: msg`Invitations by email, to accept or decline in the inbox.`,
          },
          {
            kind: 'changed',
            text: msg`Your theme, your language and your tours follow you on all your devices.`,
          },
        ],
      },
      {
        area: area.interface,
        changes: [
          {
            kind: 'changed',
            text: msg`The actions that delete are red, and last in the menus.`,
          },
          {
            kind: 'fixed',
            text: msg`Dates, numbers and durations follow the language of the interface: “33 min ago”, “89%”.`,
          },
          { kind: 'fixed', text: msg`The first click after a window closes works.` },
        ],
      },
    ],
  },
];

/** The newest version: the user menu names it, and the What's new dialog opened again shows it. */
export const LATEST_RELEASE: ReleaseNote = RELEASE_NOTES[0];

/** The version that the What's new dialog shows when it opens by itself. */
export const ANNOUNCED_RELEASE: ReleaseNote = RELEASE_NOTES.find(
  note => note.version === ANNOUNCED_VERSION,
)!;

/** The line of the versions on the page, e.g. `0.7`. */
export const releaseLine = (version: string): string => version.split('.').slice(0, 2).join('.');
