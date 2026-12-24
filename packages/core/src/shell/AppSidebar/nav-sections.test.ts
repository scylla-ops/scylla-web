// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { msg } from '@lingui/core/macro';
import type { NavSectionDefinition, RoutePermission } from '@scylla/core-sdk';
import { testPermission } from '../../routing/__test__/test-permission.fixture.ts';
import type { NavEntry } from '../../routing/compilation/nav-entries.ts';
import { fillPath } from '../../routing/compilation/route-path.ts';
import { navSectionsFor, type NavSectionsInput } from './nav-sections.ts';

const LIST_SECRETS = testPermission('LIST_SECRETS');
const LIST_PIPELINES = testPermission('LIST_PIPELINES');
const LIST_USERS = testPermission('LIST_USERS');

const entry = (overrides: Partial<NavEntry> = {}): NavEntry => ({
  section: 'workspace',
  title: msg`Secrets`,
  mount: 'workspace',
  url: 'secrets',
  pattern: [':workspaceSlug', 'secrets'],
  permission: LIST_SECRETS,
  ...overrides,
});

const SECTIONS: readonly NavSectionDefinition[] = [
  { id: 'workspace', title: msg`Workspace` },
  { id: 'system', title: msg`System` },
];

const sectionsFor = (
  entries: readonly NavEntry[],
  held: readonly RoutePermission[],
  overrides: Partial<NavSectionsInput> = {},
) =>
  navSectionsFor({
    entries,
    sections: SECTIONS,
    hrefOf: ({ pattern }) => fillPath(pattern, { workspaceSlug: 'acme-corp' }),
    can: permission => held.includes(permission),
    translate: message => message.message ?? message.id,
    ...overrides,
  });

const titles = (sections: ReturnType<typeof sectionsFor>) =>
  sections.flatMap(section => section.items.map(item => item.title));

describe('navSectionsFor', () => {
  it('keeps an entry whose permission the user holds', () => {
    expect(titles(sectionsFor([entry()], [LIST_SECRETS]))).toEqual(['Secrets']);
  });

  it('removes an entry whose permission the user lacks', () => {
    expect(titles(sectionsFor([entry()], [LIST_PIPELINES]))).toEqual([]);
  });

  it('always keeps an entry that declares no permission', () => {
    const entries = [entry({ permission: undefined, title: msg`Dashboard`, url: 'dashboard' })];
    expect(titles(sectionsFor(entries, []))).toEqual(['Dashboard']);
  });

  it('filters per entry, not per section', () => {
    const entries = [
      entry(),
      entry({ title: msg`Pipelines`, url: 'pipelines', permission: LIST_PIPELINES }),
    ];
    expect(titles(sectionsFor(entries, [LIST_SECRETS]))).toEqual(['Secrets']);
  });

  it('drops a section left empty', () => {
    const entries = [
      entry({ section: 'system', title: msg`Users`, url: 'users', permission: LIST_USERS }),
    ];

    expect(sectionsFor(entries, [])).toEqual([]);
  });

  it('keeps what says where a section goes in the rail', () => {
    const sections: NavSectionDefinition[] = [
      {
        id: 'workspace',
        title: msg`Workspace`,
        within: { railItem: 'parent', titleParam: 'name' },
      },
    ];
    const [section] = navSectionsFor({
      entries: [entry({ permission: undefined })],
      sections,
      hrefOf: () => '/acme/secrets',
      can: () => true,
      translate: message => message.message ?? '',
    });

    expect(section?.within).toEqual({ railItem: 'parent', titleParam: 'name' });
  });

  it('keeps the order in which the extensions declare the sections', () => {
    const entries = [
      entry({ section: 'system', title: msg`Users`, url: 'users', permission: LIST_USERS }),
      entry(),
    ];
    const sections = sectionsFor(entries, [LIST_USERS, LIST_SECRETS]);

    expect(sections.map(section => section.id)).toEqual(['workspace', 'system']);
  });

  it('opens an entry at its URL, and keeps its path in the mount for the extensions', () => {
    const [workspace] = sectionsFor([entry()], [LIST_SECRETS]);
    expect(workspace.items[0]).toMatchObject({ href: '/acme-corp/secrets', url: 'secrets' });
  });

  it('drops an entry whose URL the current parameters cannot fill', () => {
    const sections = sectionsFor([entry()], [LIST_SECRETS], { hrefOf: () => null });
    expect(titles(sections)).toEqual([]);
  });

  it('folds the links of one group under one item, at the place of its first link', () => {
    const group = { id: 'machines', title: msg`Machines` };
    const entries = [
      entry({ permission: undefined, title: msg`Dashboard`, url: 'dashboard' }),
      entry({ permission: undefined, title: msg`Runners`, url: 'runners', group }),
      entry({ permission: undefined, title: msg`Secrets`, url: 'secrets' }),
      entry({ permission: undefined, title: msg`Apps`, url: 'apps', group }),
    ];

    const [section] = sectionsFor(entries, []);

    expect(section?.items.map(node => node.title)).toEqual(['Dashboard', 'Machines', 'Secrets']);
    const machines = section?.items[1];
    expect(machines && 'items' in machines ? machines.items.map(item => item.title) : []).toEqual([
      'Runners',
      'Apps',
    ]);
  });

  it('puts the path of the action of a link after its URL', () => {
    const CREATE = testPermission('CREATE_SECRET');
    const action = (path: string) => ({ label: msg`New secret`, path, permission: CREATE });
    const actionOf = (path: string, held: readonly RoutePermission[]) =>
      sectionsFor([entry({ action: action(path) })], [LIST_SECRETS, ...held])[0]?.items[0];

    expect(actionOf('?add', [CREATE])).toMatchObject({
      href: '/acme-corp/secrets',
      action: { label: 'New secret', href: '/acme-corp/secrets?add' },
    });
    expect(actionOf('/new', [CREATE])).toMatchObject({
      action: { href: '/acme-corp/secrets/new' },
    });
    expect(actionOf('?add', [])).toMatchObject({ action: undefined });
  });

  it('gives an action with no permission to each person who sees the link', () => {
    const [section] = sectionsFor(
      [entry({ action: { label: msg`New secret`, path: '?add' } })],
      [LIST_SECRETS],
    );

    expect(section?.items[0]).toMatchObject({ action: { label: 'New secret' } });
  });

  it('translates the heading of a link', () => {
    const [section] = sectionsFor(
      [entry({ heading: msg`Quick filters`, permission: undefined })],
      [],
    );

    expect(section?.items[0]).toMatchObject({ heading: 'Quick filters' });
  });

  it('gives the heading of a hidden link to the next link of its run', () => {
    const [section] = sectionsFor(
      [
        entry({ heading: msg`People`, title: msg`Users`, url: 'users', permission: LIST_USERS }),
        entry({ title: msg`Roles`, url: 'roles' }),
        entry({ heading: msg`Server`, title: msg`Pipelines`, url: 'pipelines' }),
      ],
      [LIST_SECRETS],
    );

    expect(section?.items.map(item => 'heading' in item && item.heading)).toEqual([
      'People',
      'Server',
    ]);
  });

  it('drops the heading of a run with no link to show', () => {
    const [section] = sectionsFor(
      [
        entry({ heading: msg`People`, title: msg`Users`, url: 'users', permission: LIST_USERS }),
        entry({ heading: msg`Server`, title: msg`Pipelines`, url: 'pipelines' }),
        entry({ title: msg`Settings`, url: 'settings' }),
      ],
      [LIST_SECRETS],
    );

    expect(section?.items.map(item => 'heading' in item && item.heading)).toEqual([
      'Server',
      undefined,
    ]);
  });
});
