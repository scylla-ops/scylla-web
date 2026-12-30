import { msg } from '@lingui/core/macro';
import type { MessageDescriptor } from '@lingui/core';
import CirclePauseIcon from '@lucide/svelte/icons/circle-pause';
import KeyRoundIcon from '@lucide/svelte/icons/key-round';
import MonitorIcon from '@lucide/svelte/icons/monitor';
import MoonIcon from '@lucide/svelte/icons/moon';
import SmileIcon from '@lucide/svelte/icons/smile';
import SunIcon from '@lucide/svelte/icons/sun';
import UserPlusIcon from '@lucide/svelte/icons/user-plus';
import { Permission } from '@platform/authz';
import type { LucideIcon } from '@scylla/ui';
import {
  commandForm,
  routeParams,
  type ActionCommand,
  type ChoiceCommand,
  type CreateCommand,
  type ToggleCommand,
} from '@scylla/core-sdk';
import {
  currentMotionPreference,
  currentThemePreference,
  setMotionPreference,
  setThemePreference,
  type ThemePreference,
} from '@scylla/ui/stores';
import { avatarMessages } from './messages/avatar.messages.ts';
import { openGlyphAvatar } from './ui/components/UserAvatarCard/photo-focus.state.svelte.ts';

const TYPE = msg`Theme`;

const theme = (
  value: ThemePreference,
  title: MessageDescriptor,
  keywords: MessageDescriptor,
  icon: LucideIcon,
): ChoiceCommand => ({
  id: `user.theme-${value}`,
  kind: 'choice',
  type: TYPE,
  title,
  keywords,
  icon,
  current: () => currentThemePreference() === value,
  select: () => setThemePreference(value),
});

/** The same entry as the account menu: it opens the editor of the glyph avatar. */
const glyphAvatar: ActionCommand = {
  id: 'user.glyph-avatar',
  kind: 'action',
  title: avatarMessages.makeAvatar,
  keywords: msg`glyph dicebear profile photo picture figure`,
  icon: SmileIcon,
  run: openGlyphAvatar,
};

const createCommands: readonly CreateCommand[] = [
  {
    id: 'user.create',
    kind: 'create',
    title: msg`Add user`,
    keywords: msg`create new account person instance`,
    icon: UserPlusIcon,
    permission: Permission.CREATE_USER,
    form: commandForm({ load: () => import('./ui/admin/AddUserDialog/AddUserDialog.svelte') }),
  },
  {
    id: 'user.create-token',
    kind: 'create',
    title: msg`New personal token`,
    keywords: msg`create add api key`,
    icon: KeyRoundIcon,
    // The section of the tokens opens its form with `?add`. A user with no workspace has the
    // same section out of the workspaces.
    form: {
      path: () => {
        const { workspaceSlug } = routeParams();
        return `${workspaceSlug ? `/${workspaceSlug}` : ''}/account/tokens?add`;
      },
    },
  },
];

/** Off: the app follows the setting of the operating system. */
const reduceMotion: ToggleCommand = {
  id: 'user.reduce-motion',
  kind: 'toggle',
  type: msg`Motion`,
  title: msg`Reduce motion`,
  keywords: msg`animation accessibility still stop`,
  icon: CirclePauseIcon,
  on: () => currentMotionPreference() === 'reduce',
  set: on => setMotionPreference(on ? 'reduce' : 'system'),
};

export const userCommands = [
  theme('light', msg`Light theme`, msg`bright day white`, SunIcon),
  theme('dark', msg`Dark theme`, msg`night black`, MoonIcon),
  theme('system', msg`System theme`, msg`auto os device`, MonitorIcon),
  reduceMotion,
  glyphAvatar,
  ...createCommands,
];
