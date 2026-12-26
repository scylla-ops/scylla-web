import { afterEach, describe, expect, it } from 'vitest';
import type { GoCommand } from '@scylla/core-sdk';
import { installTestNavigator } from '@test/navigator.ts';
import { releaseNotesCommands } from '../release-notes.commands.ts';

let restore = () => {};
afterEach(() => restore());

describe('releaseNotesCommands', () => {
  it('opens the release notes at each version, in the workspace of the page', () => {
    restore = installTestNavigator({ params: { workspaceSlug: 'acme' } }).restore;
    const commands = releaseNotesCommands as readonly GoCommand[];

    expect(commands.map(command => command.path())).toEqual([
      '/acme/help/changelog/0.8.7',
      '/acme/help/changelog/0.8.6',
      '/acme/help/changelog/0.8.5',
      '/acme/help/changelog/0.8.4',
      '/acme/help/changelog/0.8.3',
      '/acme/help/changelog/0.8.2',
      '/acme/help/changelog/0.8.1',
      '/acme/help/changelog/0.8.0',
      '/acme/help/changelog/0.7.7',
      '/acme/help/changelog/0.7.6',
      '/acme/help/changelog/0.7.5',
      '/acme/help/changelog/0.7.4',
      '/acme/help/changelog/0.7.3',
      '/acme/help/changelog/0.7.2',
      '/acme/help/changelog/0.7.1',
      '/acme/help/changelog/0.7.0',
    ]);
    expect(new Set(commands.map(command => command.id)).size).toBe(commands.length);
  });

  it('puts the newest version first in the command bar, as on the page', () => {
    expect(releaseNotesCommands.map(command => command.order)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
    ]);
  });

  it('names the title of each version, then "Latest" or its day', () => {
    const [latest, previous] = releaseNotesCommands;

    expect(latest?.place?.()).toBe('Minor fixes and improvements · Latest');
    expect(previous?.place?.()).toBe('Minor fixes and improvements · Dec 25');
  });

  it('hides the rows out of a workspace', () => {
    restore = installTestNavigator({ params: {} }).restore;

    expect((releaseNotesCommands[0] as GoCommand).path()).toBeNull();
  });
});
