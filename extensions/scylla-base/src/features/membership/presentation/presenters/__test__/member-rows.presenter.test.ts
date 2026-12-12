// @vitest-environment node
import { describe, it, expect } from 'vitest';
import type { MemberEntity, MemberRoleEntity } from '@base/features/access';
import {
  buildMemberRows,
  buildProjectMemberRows,
  filterMemberRows,
  memberProfile,
} from '../member-rows.presenter.ts';

const role = (overrides: Partial<MemberRoleEntity>): MemberRoleEntity => ({
  scopeKind: 'workspace',
  scopeId: 'w',
  scopeName: 'acme',
  role: 'member',
  roleKey: 'workspace-member',
  roleName: 'Workspace member',
  ...overrides,
});

const member = (roles: MemberRoleEntity[], actorKind = 'user'): MemberEntity => ({
  actorId: 'a',
  actorKind,
  displayName: 'Lina',
  handle: 'lina',
  runner: false,
  roles,
});

const project = role({ scopeKind: 'project', scopeId: 'p', scopeName: 'api', roleKey: 'project-editor' });

describe('buildMemberRows', () => {
  it('splits the roles by scope, and keeps the oldest date', () => {
    const old = new Date('2026-01-01');
    const [row] = buildMemberRows([
      member([role({ grantedAt: new Date('2026-05-01') }), { ...project, grantedAt: old }]),
    ]);

    expect(row?.workspaceRoles).toHaveLength(1);
    expect(row?.projectRoles).toHaveLength(1);
    expect(row?.addedAt).toEqual(old);
  });

  it('has no date when no grant tells one', () => {
    expect(buildMemberRows([member([role({})])])[0]?.addedAt).toBeUndefined();
  });

  it('tells a person, a runner and another app apart', () => {
    const rows = buildMemberRows([
      member([]),
      { ...member([], 'app'), runner: true },
      member([], 'app'),
    ]);

    expect(rows.map(row => [row.tab, row.kind])).toEqual([
      ['people', 'person'],
      ['apps', 'runner'],
      ['apps', 'app'],
    ]);
  });

  it.each([
    ['owner', 'project-admin'],
    ['workspace-admin', 'project-admin'],
    ['workspace-member', 'project-editor'],
    ['workspace-viewer', 'project-viewer'],
    ['agent', 'project-agent'],
  ])('gives %s the power of %s on every project', (roleKey, projectRoleKey) => {
    const [row] = buildMemberRows([member([role({ roleKey })])]);

    expect(row?.allProjectsRoleKey).toBe(projectRoleKey);
  });

  it('keeps the strongest workspace role for every project', () => {
    const [row] = buildMemberRows([member([role({}), role({ roleKey: 'workspace-admin' })])]);

    expect(row?.allProjectsRoleKey).toBe('project-admin');
  });

  it.each(['app-creator', 'a-custom-role'])('claims no project access for %s', roleKey => {
    const [row] = buildMemberRows([member([role({ roleKey })])]);

    expect(row?.allProjectsRoleKey).toBeUndefined();
  });

  it('does not take a role on one project for every project', () => {
    const [row] = buildMemberRows([member([project])]);

    expect(row?.allProjectsRoleKey).toBeUndefined();
  });

  it('puts an app on the tab of the apps', () => {
    expect(buildMemberRows([member([role({})], 'app')])[0]?.tab).toBe('apps');
  });
});

describe('memberProfile', () => {
  it('keeps the photo, the color and the glyph that a member chose', () => {
    const [row] = buildMemberRows([
      { ...member([role({})]), avatarUrl: '/images/img-1', avatarColor: 'chart-4' },
    ]);
    const [runner] = buildProjectMemberRows([
      { ...member([project], 'app'), avatarGlyph: 'server', avatarColor: 'chart-3' },
    ]);

    expect(memberProfile(row)).toEqual({
      displayName: 'Lina',
      username: 'lina',
      avatarUrl: '/images/img-1',
      avatarColor: 'chart-4',
    });
    expect(memberProfile(runner)).toEqual({
      displayName: 'Lina',
      username: 'lina',
      avatarGlyph: 'server',
      avatarColor: 'chart-3',
    });
  });

  it('gives no avatar to a member that chose none', () => {
    const [row] = buildMemberRows([member([role({})])]);

    expect(memberProfile(row)).toEqual({ displayName: 'Lina', username: 'lina' });
  });
});

describe('filterMemberRows', () => {
  const rows = buildMemberRows([member([role({})]), { ...member([role({})], 'app'), displayName: 'bot', handle: '' }]);

  it('keeps the tab, then the search on the name and the handle', () => {
    expect(filterMemberRows(rows, 'people', '')).toHaveLength(1);
    expect(filterMemberRows(rows, 'apps', 'bot')).toHaveLength(1);
    expect(filterMemberRows(rows, 'people', 'LIN')).toHaveLength(1);
    expect(filterMemberRows(rows, 'people', 'nobody')).toHaveLength(0);
  });
});

describe('buildProjectMemberRows', () => {
  it('shows the nearest scope first, each one once', () => {
    const [row] = buildProjectMemberRows([member([role({}), project, { ...project, roleKey: 'other' }])]);

    expect(row?.scopes.map(scope => scope.scopeKind)).toEqual(['project', 'workspace']);
    expect(row?.inheritedOnly).toBe(false);
  });

  it('knows a member with only a role from above', () => {
    expect(buildProjectMemberRows([member([role({})])])[0]?.inheritedOnly).toBe(true);
  });

  it('puts the roles of the project before the roles from above', () => {
    const rows = buildProjectMemberRows([
      { ...member([role({})]), actorId: 'above' },
      { ...member([project]), actorId: 'here' },
    ]);

    expect(rows.map(row => row.actorId)).toEqual(['here', 'above']);
  });
});
