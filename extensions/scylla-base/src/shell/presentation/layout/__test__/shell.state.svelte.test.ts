import { flushSync } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetPermissionSync } from '@base/features/access';
import { can, Permission, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { withQueryClient, withRegistry } from '@test/render.ts';
import { createShell } from '../shell.state.svelte.ts';

const create = vi.fn(() => Promise.resolve({ id: 'w-1', name: 'Acme', slug: 'acme' }));
const check = vi.fn((_object: unknown, names: string[]) => Promise.resolve(new Set(names)));

let teardown: Array<() => void> = [];
let url: SvelteMap<string, string>;

beforeEach(() => {
  vi.useFakeTimers();
  check.mockReset();
  localStorage.setItem('userId', 'ada');
  url = new SvelteMap([['pathname', '/acme/jobs']]);
  contextStore.getState().setWorkspace('w-a', 'Acme', 'acme');
  teardown = [
    withQueryClient().restore,
    withRegistry({
      access: { accessRepository: { check } },
      workspace: { workspaceRepository: { listMine: () => Promise.resolve([]), create } },
    }),
    installTestNavigator({ pathname: () => url.get('pathname') ?? '' }).restore,
  ];
});

afterEach(() => {
  teardown.reverse().forEach(restore => restore());
  resetPermissionSync();
  permissionsStore.setState({ permissions: null });
  contextStore.getState().reset();
  localStorage.clear();
  vi.useRealTimers();
});

const openShell = async () => {
  let shell!: ReturnType<typeof createShell>;
  teardown.push($effect.root(() => void (shell = createShell())));
  flushSync();
  await vi.advanceTimersByTimeAsync(0);
  return shell;
};

/** A page of the same workspace: the context does not change. */
const goTo = async (pathname: string) => {
  url.set('pathname', pathname);
  flushSync();
  // No time passes: the retry with a delay does not run.
  await vi.advanceTimersByTimeAsync(0);
};

describe('the permissions on a change of page', () => {
  it('are read again when the last read failed', async () => {
    check.mockRejectedValue(new ScyllaError('down', { code: 'UNAVAILABLE' }));
    await openShell();
    expect(can(Permission.LIST_PROJECTS_BY_WORKSPACE)).toBe(false);

    check.mockImplementation((_object, names) => Promise.resolve(new Set(names)));
    await goTo('/acme/access/members');

    expect(can(Permission.LIST_PROJECTS_BY_WORKSPACE)).toBe(true);
  });

  it('are not read again after a good read', async () => {
    check.mockImplementation((_object, names) => Promise.resolve(new Set(names)));
    await openShell();
    const reads = check.mock.calls.length;
    expect(reads).toBeGreaterThan(0);

    await goTo('/acme/access/members');

    expect(check).toHaveBeenCalledTimes(reads);
  });
});

it('creates the first workspace one time for two submits, also while it reads the icon', async () => {
  const shell = await openShell();

  void shell.createFirstWorkspace({ name: 'Acme', slug: '' });
  void shell.createFirstWorkspace({ name: 'Acme', slug: '' });
  await vi.advanceTimersByTimeAsync(0);

  expect(create).toHaveBeenCalledOnce();
});
