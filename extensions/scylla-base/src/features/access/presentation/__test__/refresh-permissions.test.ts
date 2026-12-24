import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { waitFor } from '@testing-library/svelte';
import { toast } from 'svelte-sonner';
import { authorizationReady, can, Permission, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { runOnSuccess } from '@test/queries.ts';
import { withQueryClient, withRegistry } from '@test/render.ts';
import { workspaceRef, type ObjectRef } from '../../domain/structs/object-ref.struct.ts';
import {
  accessMutations,
  refreshMyPermissions,
  resetPermissionSync,
  syncMyPermissions,
} from '../access.queries.ts';

vi.mock('svelte-sonner', () => ({ toast: { warning: vi.fn(), error: vi.fn() } }));

const unavailable = () => new ScyllaError('down', { code: 'UNAVAILABLE' });
const denied = () => new ScyllaError('no', { code: 'PERMISSION_DENIED' });

/** Every permission of the object. */
const all = (_object: ObjectRef, names: string[]) => Promise.resolve(new Set(names));
const check = vi.fn<typeof all>();
let restore: () => void = () => undefined;

const open = (workspaceId: string | null, projectId: string | null = null) => {
  contextStore.setState({
    workspace: { id: workspaceId, name: workspaceId, slug: workspaceId },
    project: { id: projectId, name: projectId },
  });
  syncMyPermissions(workspaceId, projectId);
};
const canListProjects = () => can(Permission.LIST_PROJECTS_BY_WORKSPACE);

beforeEach(() => {
  vi.clearAllMocks();
  check.mockImplementation(all);
  localStorage.setItem('userId', 'ada');
  const cache = withQueryClient();
  const registry = withRegistry({ access: { accessRepository: { check } } });
  restore = () => {
    registry();
    cache.restore();
  };
});

afterEach(() => {
  restore();
  resetPermissionSync();
  permissionsStore.setState({ permissions: null });
  contextStore.getState().reset();
  localStorage.clear();
});

describe('refreshMyPermissions', () => {
  it('writes the answer, for the workspace that it read', async () => {
    open('w-a');

    expect(await refreshMyPermissions()).toBe('fresh');

    expect(canListProjects()).toBe(true);
    expect(authorizationReady()).toBe(true);
  });

  it('keeps the permissions of the same person and objects when the read fails for a moment', async () => {
    open('w-a');
    await refreshMyPermissions();
    check.mockRejectedValue(unavailable());

    expect(await refreshMyPermissions()).toBe('kept');

    expect(canListProjects()).toBe(true);
  });

  it('reads again at the next navigation after a failure', async () => {
    open('w-a');
    await refreshMyPermissions();
    check.mockRejectedValue(unavailable());
    await refreshMyPermissions();
    check.mockClear();

    syncMyPermissions('w-a', null);

    expect(check).toHaveBeenCalled();
  });

  it.each([['PERMISSION_DENIED', denied], ['an unknown error', () => new Error('boom')]])(
    'empties the permissions on %s',
    async (_name, failure) => {
      open('w-a');
      await refreshMyPermissions();
      check.mockRejectedValue(failure());

      expect(await refreshMyPermissions()).toBe('none');

      expect(canListProjects()).toBe(false);
    },
  );

  it('never keeps the permissions of another workspace or of another person', async () => {
    open('w-a');
    await refreshMyPermissions();
    check.mockRejectedValue(unavailable());

    open('w-b');
    expect(await refreshMyPermissions()).toBe('none');
    expect(permissionsStore.getState().permissions?.scopes).toEqual([]);

    check.mockImplementation(all);
    await refreshMyPermissions();
    check.mockRejectedValue(unavailable());
    localStorage.setItem('userId', 'grace');
    expect(await refreshMyPermissions()).toBe('none');
  });

  it('ignores the answer of the old workspace that comes after the one of the new', async () => {
    let answerA: (value: Set<string>) => void = () => undefined;
    check.mockImplementation((object, names) =>
      object.id === 'w-a' ? new Promise(resolve => (answerA = resolve)) : all(object, names),
    );
    open('w-a');
    const first = refreshMyPermissions();
    open('w-b');
    await waitFor(() => expect(canListProjects()).toBe(true));

    answerA(new Set());

    expect(await first).toBe('late');
    expect(canListProjects()).toBe(true);
    expect(authorizationReady()).toBe(true);
  });

  it('is not ready between a change of workspace and its answer', async () => {
    open('w-a');
    await refreshMyPermissions();
    check.mockReturnValue(new Promise(() => {}));

    open('w-b');

    expect(authorizationReady()).toBe(false);
  });

  it('forgets the kept permissions at the sign-out', async () => {
    open('w-a');
    await refreshMyPermissions();
    resetPermissionSync();
    check.mockRejectedValue(unavailable());

    expect(await refreshMyPermissions()).toBe('none');
  });
});

describe('after a failed read', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  /** The reads of the workspace, not of the platform. */
  const reads = () => check.mock.calls.filter(([object]) => object.kind === 'workspace').length;

  it('reads again with a growing delay, until the server answers', async () => {
    check.mockRejectedValue(unavailable());
    open('w-a');
    await vi.advanceTimersByTimeAsync(0);
    expect(reads()).toBe(1);
    expect(canListProjects()).toBe(false);

    for (const [index, delay] of [2_000, 4_000, 8_000].entries()) {
      await vi.advanceTimersByTimeAsync(delay - 1);
      expect(reads()).toBe(index + 1);
      await vi.advanceTimersByTimeAsync(1);
      expect(reads()).toBe(index + 2);
    }

    check.mockImplementation(all);
    await vi.advanceTimersByTimeAsync(16_000);
    expect(canListProjects()).toBe(true);
    const total = reads();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(reads()).toBe(total);

    // The next page of the same workspace has the answer already.
    open('w-a');
    await vi.advanceTimersByTimeAsync(0);
    expect(reads()).toBe(total);
  });

  it('takes a removed role off the page without the person, after a refresh that failed', async () => {
    open('w-a');
    await vi.advanceTimersByTimeAsync(0);
    check.mockRejectedValueOnce(unavailable());
    expect(await refreshMyPermissions()).toBe('kept');
    expect(canListProjects()).toBe(true);

    check.mockResolvedValue(new Set());
    await vi.advanceTimersByTimeAsync(2_000);

    expect(canListProjects()).toBe(false);
  });

  it.each([
    ['another workspace', () => open('w-b')],
    ['the sign-out', () => localStorage.removeItem('userId')],
    ['a reset', () => resetPermissionSync()],
  ])('reads the old objects no more after %s', async (_name, leave) => {
    check.mockRejectedValue(unavailable());
    open('w-a');
    await vi.advanceTimersByTimeAsync(0);
    check.mockClear();
    check.mockImplementation(all);

    leave();
    await vi.advanceTimersByTimeAsync(600_000);

    expect(check.mock.calls.filter(([object]) => object.id === 'w-a')).toEqual([]);
  });

  it('does not repeat a read that the server refuses', async () => {
    check.mockRejectedValue(denied());
    open('w-a');
    await vi.advanceTimersByTimeAsync(600_000);

    expect(reads()).toBe(1);
  });
});

describe('a role change', () => {
  const grant = () =>
    runOnSuccess(accessMutations.grant(), undefined, {
      object: workspaceRef('w-a'),
      role: 'viewer',
      actorId: 'bob',
    });

  it('says one time that the change is saved when the permissions do not refresh', async () => {
    open('w-a');
    await refreshMyPermissions();
    check.mockRejectedValue(unavailable());

    grant();
    grant();

    await waitFor(() => expect(toast.warning).toHaveBeenCalled());
    // The first of the two reads is late: the last one tells. A later one replaces its toast.
    expect(toast.warning).toHaveBeenCalledExactlyOnceWith(
      'The change is saved, but your permissions did not refresh. Reload the page if an access is missing.',
      { id: 'permissions-not-refreshed' },
    );
    expect(canListProjects()).toBe(true);
  });

  it('says nothing when they refresh', async () => {
    open('w-a');
    grant();

    await waitFor(() => expect(canListProjects()).toBe(true));
    expect(toast.warning).not.toHaveBeenCalled();
  });
});
