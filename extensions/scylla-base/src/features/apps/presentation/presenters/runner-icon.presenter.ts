import { imageUrl } from '@platform/grpc';
import type { IconChoice } from '@scylla/ui';
import { glyphAvatarKey } from '@scylla/ui/structs';
import type {
  CustomIcon,
  CustomIconChange,
} from '@shared/domain/structs/custom-icon.struct.ts';
import type { UserIdentityProfile } from '@shared/presentation/presenters/user-identity.presenter.ts';
import type { AppEntity } from '@base/features/apps/domain/entities/app.entity.ts';

/** The glyph of a runner with no icon: a bot in the color of the information. */
export const DEFAULT_RUNNER_GLYPH = 'bot';
export const DEFAULT_RUNNER_COLOR = 'info';

/** The glyph of another app with no icon: blocks in grey, as `IdentityAvatar` shows it. */
export const DEFAULT_APP_GLYPH = 'blocks';
export const DEFAULT_APP_COLOR = 'muted-foreground';

/** The default icon of an app: the one of a runner, or the one of another app. */
export const defaultAppIcon = (runner: boolean): { glyph: string; color: string } =>
  runner
    ? { glyph: DEFAULT_RUNNER_GLYPH, color: DEFAULT_RUNNER_COLOR }
    : { glyph: DEFAULT_APP_GLYPH, color: DEFAULT_APP_COLOR };

/**
 * How an app shows in `IdentityAvatar`: its name, and the icon that an admin chose. With no
 * `runner`, it is a runner.
 */
export const runnerProfile = (
  runner: Pick<AppEntity, 'name' | 'icon'> & { runner?: boolean },
): UserIdentityProfile => {
  const profile = { username: '', displayName: runner.name };
  switch (runner.icon?.kind) {
    case 'image':
      return { ...profile, avatarUrl: imageUrl(runner.icon.imageId) };
    case 'glyph':
      return {
        ...profile,
        avatarGlyph: runner.icon.name,
        avatarColor: runner.icon.color ?? defaultAppIcon(runner.runner ?? true).color,
      };
    default:
      return profile;
  }
};

/** The choice of the icon picker when it opens on an app: a runner by default. */
export const runnerIconChoice = (
  icon: CustomIcon | undefined,
  defaultColor = DEFAULT_RUNNER_COLOR,
): IconChoice => {
  switch (icon?.kind) {
    case 'image':
      // A glyph avatar opens on its options, for a new edit.
      return icon.glyph
        ? { kind: 'avatar', avatar: icon.glyph }
        : { kind: 'image', url: imageUrl(icon.imageId) };
    case 'glyph':
      return { kind: 'glyph', name: icon.name, color: icon.color ?? defaultColor };
    default:
      return { kind: 'default' };
  }
};

/**
 * The change that a choice of the picker makes. Undefined when the icon stays: the image that the
 * runner has, the same glyph avatar, or the default icon of a runner that has no icon.
 */
export const runnerIconChange = async (
  choice: IconChoice,
  current: CustomIcon | undefined,
): Promise<CustomIconChange | undefined> => {
  switch (choice.kind) {
    case 'image':
      return choice.file
        ? { kind: 'image', data: new Uint8Array(await choice.file.arrayBuffer()) }
        : undefined;
    case 'avatar':
      return current?.kind === 'image' &&
        current.glyph &&
        glyphAvatarKey(current.glyph) === glyphAvatarKey(choice.avatar)
        ? undefined
        : { kind: 'avatar', avatar: choice.avatar };
    case 'glyph':
      return { kind: 'glyph', name: choice.name, color: choice.color };
    default:
      return current ? { kind: 'default' } : undefined;
  }
};
