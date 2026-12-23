// @vitest-environment node
import { describe, it, expect } from 'vitest';
import type { RoleEntity } from '@base/features/roles';
import { summaryLines } from '../add-members.presenter.ts';

const role = (
  grantName: string,
  name: string,
  permissions: string[],
  level: RoleEntity['level'] = 'workspace',
): RoleEntity => ({
  key: `${level}-${grantName}`,
  name,
  description: '',
  level,
  holder: 'people',
  grantName,
  builtin: false,
  fullControl: false,
  permissions,
  holderCount: 0,
});

const roles = [
  role('viewer', 'Viewer', ['a', 'b']),
  role('editor', 'Editor', ['a', 'b', 'c', 'd'], 'project'),
  role('small', 'Small', ['a'], 'project'),
];

describe('summaryLines', () => {
  it('tells the permissions of a workspace role in every project', () => {
    expect(
      summaryLines({
        roles,
        workspaceRoles: ['viewer'],
        projectRows: [],
        workspaceName: 'acme',
      }),
    ).toEqual(['Viewer in acme: 2 permissions in every project.']);
  });

  it('counts only what a project role adds', () => {
    const lines = summaryLines({
      roles,
      workspaceRoles: ['viewer'],
      projectRows: [
        { role: 'editor', projectName: 'api' },
        { role: 'small', projectName: 'web' },
      ],
      workspaceName: 'acme',
    });

    expect(lines[1]).toBe('Editor adds 2 in api.');
    expect(lines[2]).toBe('Small adds nothing in web, because the workspace role covers it.');
  });

  it('names the role of the level that the person chose when two levels share a grant name', () => {
    const admins = [
      role('admin', 'Workspace admin', ['a', 'b', 'c', 'd', 'e']),
      role('admin', 'Project admin', ['c', 'd'], 'project'),
    ];
    const lines = (all: RoleEntity[], workspaceRole: string) =>
      summaryLines({
        roles: [...all, role('member', 'Workspace member', ['a', 'c'])],
        workspaceRoles: [workspaceRole],
        projectRows: [{ role: 'admin', projectName: 'api' }],
        workspaceName: 'acme',
      });

    // The order of the list of the server does not count.
    for (const all of [admins, [...admins].reverse()]) {
      expect(lines(all, 'member')).toEqual([
        'Workspace member in acme: 2 permissions in every project.',
        'Project admin adds 1 in api.',
      ]);
      expect(lines(all, 'admin')).toEqual([
        'Workspace admin in acme: 5 permissions in every project.',
        'Project admin adds nothing in api, because the workspace role covers it.',
      ]);
    }
  });

  it('leaves out a row with no role or no project', () => {
    const lines = summaryLines({
      roles,
      workspaceRoles: [],
      projectRows: [
        { role: '', projectName: 'api' },
        { role: 'editor', projectName: '' },
      ],
      workspaceName: 'acme',
    });

    expect(lines).toEqual([]);
  });
});
