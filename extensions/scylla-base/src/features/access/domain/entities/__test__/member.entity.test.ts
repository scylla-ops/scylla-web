// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { projectRef, workspaceRef } from '../../structs/object-ref.struct.ts';
import {
  withGrantedRole,
  withRevokedRole,
  type MemberEntity,
  type MemberRoleEntity,
} from '../member.entity.ts';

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

const member = (actorId: string, roles: MemberRoleEntity[], actorKind = 'user'): MemberEntity => ({
  actorId,
  actorKind,
  displayName: actorId,
  handle: actorId,
  runner: false,
  roles,
});

const workspace = workspaceRef('w-1');
const project = projectRef('p-1');

describe('withRevokedRole', () => {
  it('takes the role of this scope from this actor only', () => {
    const members = [member('ada', [viewer, editor]), member('bob', [viewer, editor])];

    expect(withRevokedRole(members, { object: project, role: 'editor', actorId: 'ada' })).toEqual([
      member('ada', [viewer]),
      member('bob', [viewer, editor]),
    ]);
  });

  it('keeps a role with the same name in another scope', () => {
    const other = { ...editor, scopeId: 'p-2' };
    const members = [member('ada', [viewer, editor, other])];

    expect(withRevokedRole(members, { object: project, role: 'editor', actorId: 'ada' })).toEqual([
      member('ada', [viewer, other]),
    ]);
  });

  it('removes a member with no role left', () => {
    const members = [member('ci', [viewer], 'app'), member('bob', [viewer])];

    expect(withRevokedRole(members, { object: workspace, role: 'viewer', actorId: 'ci' })).toEqual([
      member('bob', [viewer]),
    ]);
  });

  it('takes the project roles of a person with the last workspace role, as the server does', () => {
    const change = { object: workspace, role: 'viewer', actorId: 'ada' };

    expect(withRevokedRole([member('ada', [viewer, editor])], change)).toEqual([]);
    expect(withRevokedRole([member('ada', [viewer, editor], 'app')], change)).toEqual([
      member('ada', [editor], 'app'),
    ]);
  });

  it('gives the same list when no member holds the role', () => {
    const members = [member('ada', [viewer])];

    expect(withRevokedRole(members, { object: project, role: 'editor', actorId: 'ada' })).toBe(
      members,
    );
  });
});

describe('withGrantedRole', () => {
  const { scopeKind: _kind, scopeId: _id, role: _role, ...known } = editor;
  const change = { object: project, role: 'editor', actorId: 'ada', known };

  it('adds the role to this actor only', () => {
    const members = [member('ada', [viewer]), member('bob', [viewer])];

    expect(withGrantedRole(members, change)).toEqual([
      member('ada', [viewer, editor]),
      member('bob', [viewer]),
    ]);
  });

  it.each([
    ['the role is already there', [member('ada', [viewer, editor])], change],
    ['the actor is not in the list', [member('bob', [viewer])], change],
    ['nothing is known of the role', [member('ada', [viewer])], { ...change, known: undefined }],
  ])('gives the same list when %s', (_, members, input) => {
    expect(withGrantedRole(members, input)).toBe(members);
  });
});
