import { describe, it, expect, vi, afterEach } from 'vitest';
import { Permission, PermissionScope } from '@platform/authz';
import { runOnSuccess, runQueryFn } from '@test/queries.ts';
import { withQueryClient, withRegistry } from '@test/render.ts';
import { accessMutations, accessQueries } from '../access.queries.ts';
import type {
  MemberAccessEntity,
  MemberEntity,
  MemberRoleEntity,
} from '@base/features/access/domain/entities/member.entity.ts';
import {
  projectRef,
  workspaceRef,
} from '@base/features/access/domain/structs/object-ref.struct.ts';

let restore: () => void = () => undefined;

afterEach(() => restore());

describe('accessQueries.myScope', () => {
  it('asks the server about this workspace, also when it is not the active one', async () => {
    const check = vi.fn((_object: unknown, names: string[]) =>
      Promise.resolve(new Set(names.filter(name => name === 'update_workspace'))),
    );
    restore = withRegistry({ access: { accessRepository: { check } } });

    const scope = await runQueryFn(accessQueries.myScope(workspaceRef('workspace-2')));

    expect(check.mock.calls[0][0]).toEqual({ kind: 'workspace', id: 'workspace-2' });
    expect(scope).toEqual({
      scope: PermissionScope.WORKSPACE,
      scopeId: 'workspace-2',
      access: { kind: 'restricted', permissions: [Permission.UPDATE_WORKSPACE] },
    });
  });

  it('keeps one cache entry for each object', () => {
    const [first, second] = ['workspace-1', 'workspace-2'].map(
      id => accessQueries.myScope(workspaceRef(id)).queryKey,
    );

    expect(first).not.toEqual(second);
  });
});

describe('accessMutations: the lists of the members, before their refresh', () => {
  const viewer: MemberRoleEntity = {
    scopeKind: 'workspace',
    scopeId: 'w-1',
    scopeName: 'Acme',
    role: 'viewer',
    roleKey: 'workspace-viewer',
    roleName: 'Workspace viewer',
  };
  const editor: MemberRoleEntity = {
    scopeKind: 'project',
    scopeId: 'p-1',
    scopeName: 'api',
    role: 'editor',
    roleKey: 'project-editor',
    roleName: 'Project editor',
  };
  const ada = (...roles: MemberRoleEntity[]): MemberEntity => ({
    actorId: 'ada',
    actorKind: 'user',
    displayName: 'Ada',
    handle: 'ada',
    runner: false,
    roles,
  });
  const input = { object: projectRef('p-1'), role: 'editor', actorId: 'ada' };
  const known = { roleKey: 'project-editor', roleName: 'Project editor', scopeName: 'api' };

  const LISTS = {
    project: accessQueries.members(projectRef('p-1')).queryKey,
    workspace: accessQueries.members(workspaceRef('w-1')).queryKey,
    other: accessQueries.members(workspaceRef('w-2')).queryKey,
    access: accessQueries.memberAccess('ada', workspaceRef('w-1')).queryKey,
  };
  const sources = new Map([['jobs.view', [viewer]]]);
  let client: ReturnType<typeof withQueryClient>['queryClient'];

  const seed = (...roles: MemberRoleEntity[]) => {
    const cache = withQueryClient();
    client = cache.queryClient;
    const restoreRegistry = withRegistry({
      access: { accessRepository: { check: vi.fn().mockResolvedValue(new Set()) } },
    });
    restore = () => {
      restoreRegistry();
      cache.restore();
    };
    client.setQueryData(LISTS.project, [ada(...roles)]);
    client.setQueryData(LISTS.workspace, [ada(...roles)]);
    client.setQueryData(LISTS.other, [ada({ ...viewer, scopeId: 'w-2' })]);
    client.setQueryData(LISTS.access, { member: ada(...roles), sources });
  };
  const rolesIn = (key: readonly unknown[]) =>
    client.getQueryData<MemberEntity[]>(key)?.map(member => member.roles);
  const access = () => client.getQueryData<MemberAccessEntity>(LISTS.access);

  it('writes the change in the list of the roles on the object, and in no other list', () => {
    seed(viewer);
    const object = workspaceRef('w-1');
    const [here, other] = [object, workspaceRef('w-2')].map(
      ref => accessQueries.list(ref).queryKey,
    );
    const entry = {
      actorId: 'bot',
      actorKind: 'app',
      displayName: 'Bot',
      handle: '',
      role: 'viewer',
    };
    client.setQueryData(here, [entry]);
    client.setQueryData(other, [entry]);

    runOnSuccess(accessMutations.grant(), undefined, { object, role: 'member', actorId: 'bot' });
    expect(client.getQueryData(here)).toEqual([entry, { ...entry, role: 'member' }]);

    runOnSuccess(accessMutations.revoke(), undefined, { object, role: 'viewer', actorId: 'bot' });
    expect(client.getQueryData(here)).toEqual([{ ...entry, role: 'member' }]);
    expect(client.getQueryData(other)).toEqual([entry]);
  });

  it('makes no list of the roles on an object that nothing read', () => {
    seed(viewer);
    const object = workspaceRef('w-1');

    runOnSuccess(accessMutations.grant(), undefined, { object, role: 'member', actorId: 'bot' });

    expect(client.getQueryData(accessQueries.list(object).queryKey)).toBeUndefined();
  });

  it('takes the role back in each list in the cache, and leaves what the roles give', () => {
    seed(viewer, editor);

    runOnSuccess(accessMutations.revoke(), undefined, input);

    expect(rolesIn(LISTS.project)).toEqual([[viewer]]);
    expect(rolesIn(LISTS.workspace)).toEqual([[viewer]]);
    expect(access()?.member?.roles).toEqual([viewer]);
    expect(access()?.sources).toBe(sources);
  });

  it('gives no member to the page of a member with no role left, as the server does', () => {
    seed(viewer);

    runOnSuccess(accessMutations.revoke(), undefined, {
      object: workspaceRef('w-1'),
      role: 'viewer',
      actorId: 'ada',
    });

    expect(rolesIn(LISTS.workspace)).toEqual([]);
    expect(access()).toEqual({ sources });
  });

  it('adds a given role to the list of its object, and to each list that shows this object', () => {
    seed(viewer);
    client.setQueryData(LISTS.workspace, [ada(viewer), { ...ada(viewer, editor), actorId: 'bob' }]);

    runOnSuccess(accessMutations.grant(), undefined, { ...input, known });

    expect(rolesIn(LISTS.project)).toEqual([[viewer, editor]]);
    expect(rolesIn(LISTS.workspace)).toEqual([
      [viewer, editor],
      [viewer, editor],
    ]);
    // No list tells if the project is in this workspace.
    expect(rolesIn(LISTS.other)).toEqual([[{ ...viewer, scopeId: 'w-2' }]]);
  });

  it('writes nothing for a given role that the caller does not describe, and makes no list', () => {
    seed(viewer);
    client.removeQueries({ queryKey: LISTS.other });

    runOnSuccess(accessMutations.grant(), undefined, input);

    expect(rolesIn(LISTS.project)).toEqual([[viewer]]);
    expect(client.getQueryData(LISTS.other)).toBeUndefined();
  });

  it('still reads the lists again', () => {
    seed(viewer, editor);

    runOnSuccess(accessMutations.revoke(), undefined, input);

    expect(client.getQueryState(LISTS.project)?.isInvalidated).toBe(true);
    expect(client.getQueryState(LISTS.access)?.isInvalidated).toBe(true);
  });
});
