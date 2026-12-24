import { afterEach, describe, expect, it, vi } from 'vitest';
import { Permission } from '@platform/authz';
import { installTestNavigator } from '@test/navigator.ts';
import type { ChoiceCommand } from '@scylla/core-sdk';
import { getThemePreference, setThemePreference } from '@scylla/ui/stores';
import { userCommands } from '../user.commands.ts';
import { photoFocus } from '../ui/components/UserAvatarCard/photo-focus.state.svelte.ts';

const navigate = vi.hoisted(() => ({ goToWorkspaceRoute: vi.fn() }));
vi.mock('@platform/context', async original => ({
  ...(await original<typeof import('@platform/context')>()),
  scyllaNavigate: navigate,
}));

afterEach(() => setThemePreference('dark'));

const command = (id: string) => {
  const found = userCommands.find(item => item.id === id);
  if (!found) throw new Error(id);
  return found;
};

const themes = userCommands.filter((item): item is ChoiceCommand => item.kind === 'choice');

describe('the theme commands', () => {
  it('changes the theme of this device', async () => {
    setThemePreference('dark');

    await (command('user.theme-light') as ChoiceCommand).select();

    expect(getThemePreference()).toBe('light');
    expect(document.documentElement).not.toHaveClass('dark');
  });

  it('says which one is the current choice', () => {
    setThemePreference('system');

    expect(themes.filter(item => item.current()).map(item => item.id)).toEqual([
      'user.theme-system',
    ]);
  });
});

describe('the command of the glyph avatar', () => {
  it('opens the card of the photo with the editor of the glyph avatar open', async () => {
    const make = command('user.glyph-avatar');
    if (make.kind !== 'action') throw new Error(make.kind);

    await make.run();

    expect(photoFocus).toEqual({ pending: true, glyph: true });
    expect(navigate.goToWorkspaceRoute).toHaveBeenCalledWith('/account/profile');
  });
});

describe('the commands that create', () => {
  it('opens the dialog of a new user for a person who can create one', () => {
    const add = command('user.create');
    expect(add.kind === 'create' && 'load' in add.form).toBe(true);
    expect(add.permission).toBe(Permission.CREATE_USER);
  });

  it.each([
    ['in a workspace', { params: { workspaceSlug: 'acme' } }, '/acme/account/tokens?add'],
    ['with no workspace', { pathname: '/account/profile' }, '/account/tokens?add'],
  ])('opens the form of a new personal token %s', (_name, page, path) => {
    const navigator = installTestNavigator(page);
    const token = command('user.create-token');

    expect(token.kind === 'create' && 'path' in token.form && token.form.path()).toBe(path);
    navigator.restore();
  });
});
