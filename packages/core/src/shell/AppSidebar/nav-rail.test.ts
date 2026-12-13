import { describe, expect, it } from 'vitest';
import type { NavItem, NavSection } from '../structs/nav-section.struct.ts';
import {
  activePageOf,
  pageRuns,
  railFor,
  secondSidebarFor,
  sectionMarks,
  selectedRailItem,
  sheetHolderOf,
  sheetSections,
} from './nav-rail.ts';

const page = (url: string, href = `/acme/${url}`): NavItem => ({ title: url, href, url });

const sections: NavSection[] = [
  {
    id: 'main',
    title: 'Main',
    items: [
      page('dashboard'),
      { id: 'machines', title: 'Machines', items: [page('runners'), page('apps')] },
    ],
  },
  {
    id: 'inner',
    title: 'Inner',
    within: { railItem: 'projects', titleParam: 'projectName' },
    items: [page('', '/acme/projects/1'), page('secrets', '/acme/projects/1/secrets')],
  },
  {
    id: 'instance',
    title: 'Instance',
    railItem: {},
    items: [page('users', '/acme/instance/users')],
  },
  {
    id: 'account',
    title: 'Account',
    noRailItem: true,
    items: [page('account/profile'), page('account/tokens')],
  },
];

describe('railFor', () => {
  it('makes one item of each link and each group, in order', () => {
    expect(railFor(sections).main.map(item => item.id)).toEqual(['dashboard', 'machines']);
  });

  it('keeps the pages of a group on its item, and names the group', () => {
    const machines = railFor(sections).main[1];

    expect(machines?.pages.map(item => item.url)).toEqual(['runners', 'apps']);
    expect(machines?.group).toBe('machines');
  });

  it('makes one item at the end of a section with railItem', () => {
    const { end } = railFor(sections);

    expect(end.map(item => item.id)).toEqual(['instance']);
    expect(end[0]?.pages.map(item => item.url)).toEqual(['users']);
  });

  it('gives no item to a section that shows within another item', () => {
    const { main, end } = railFor(sections);

    expect([...main, ...end].map(item => item.id)).not.toContain('inner');
  });
});

describe('a section with noRailItem', () => {
  it('has no row on the rail', () => {
    const { main, end } = railFor(sections);

    expect([...main, ...end].map(item => item.id)).not.toContain('account');
  });

  it('is selected by a URL of its pages, with all its pages', () => {
    const selected = selectedRailItem(railFor(sections), '/acme/account/tokens');

    expect(selected?.id).toBe('account');
    expect(selected && secondSidebarFor(selected, sections, {})).toMatchObject({
      title: 'Account',
      pages: [{ url: 'account/profile' }, { url: 'account/tokens' }],
    });
  });

  it('shows in the sheet of a phone on its pages only', () => {
    const idsOn = (pathname: string) => sheetSections(sections, pathname).map(({ id }) => id);

    expect(idsOn('/acme/account/tokens')).toContain('account');
    expect(idsOn('/acme/dashboard')).not.toContain('account');
    expect(idsOn('/acme/dashboard')).toEqual(['main', 'inner', 'instance']);
  });
});

describe('activePageOf', () => {
  it('takes the longest match, because a parent URL is a prefix of its children', () => {
    const pages = [page('', '/acme/projects/1'), page('secrets', '/acme/projects/1/secrets')];

    expect(activePageOf(pages, '/acme/projects/1/secrets')?.url).toBe('secrets');
    expect(activePageOf(pages, '/acme/projects/1/create')?.url).toBe('');
  });

  it('finds nothing for a URL of another section', () => {
    expect(activePageOf([page('runners')], '/acme/apps')).toBeUndefined();
  });
});

describe('selectedRailItem', () => {
  it('selects the item that has the page of the URL', () => {
    expect(selectedRailItem(railFor(sections), '/acme/apps/1')?.id).toBe('machines');
    expect(selectedRailItem(railFor(sections), '/acme/instance/users')?.id).toBe('instance');
  });

  it('selects nothing for a URL with no page', () => {
    expect(selectedRailItem(railFor(sections), '/acme/account')).toBeUndefined();
  });
});

describe('secondSidebarFor', () => {
  const projects = { id: 'projects', title: 'Projects', pages: [page('projects')] };

  it('shows the pages of the rail item', () => {
    const content = secondSidebarFor(projects, [], {});

    expect(content).toEqual({ id: 'projects', title: 'Projects', pages: projects.pages });
  });

  it('shows the section within the item, with the name from the parameters', () => {
    const content = secondSidebarFor(projects, sections, { projectName: 'api' });

    expect(content.id).toBe('inner');
    expect(content.title).toBe('api');
    expect(content.pages.map(item => item.url)).toEqual(['', 'secrets']);
  });

  it('uses the title of the section until the name is known', () => {
    expect(secondSidebarFor(projects, sections, {}).title).toBe('Inner');
  });
});

describe('pageRuns', () => {
  const sectionOf = (key: string) => ({ key, title: key, folded: false, onToggle: () => {} });
  const inSection = (url: string, key: string): NavItem => ({ ...page(url), section: sectionOf(key) });

  it('puts the next pages of one section in one run, and the pages with no section apart', () => {
    const runs = pageRuns([
      page('all'),
      inSection('web', 'pins'),
      inSection('api', 'g-1'),
      inSection('docs', 'g-1'),
      inSection('cli', 'ungrouped'),
    ]);

    expect(runs.map(run => [run.key, run.pages.map(item => item.url)])).toEqual([
      ['pages:0', ['all']],
      ['section:pins', ['web']],
      ['section:g-1', ['api', 'docs']],
      ['section:ungrouped', ['cli']],
    ]);
  });

  it('gives one run to pages with no section', () => {
    expect(pageRuns([page('a'), page('b')]).map(run => run.pages.length)).toEqual([2]);
  });
});

describe('sectionMarks', () => {
  it('gives one mark for each tone, a failure first, then a job that runs, then a job that waits', () => {
    const marked = (url: string, tone: 'running' | 'pending' | 'failed', label: string): NavItem => ({
      ...page(url),
      status: { tone, label },
    });

    expect(
      sectionMarks([
        marked('queue', 'pending', 'waits'),
        marked('api', 'running', 'runs'),
        page('web'),
        marked('db', 'failed', 'failed'),
        marked('ops', 'failed', 'failed'),
      ]),
    ).toEqual([
      { tone: 'failed', label: 'db: failed, ops: failed' },
      { tone: 'running', label: 'api: runs' },
      { tone: 'pending', label: 'queue: waits' },
    ]);
  });

  it('gives no mark for links with no status', () => {
    expect(sectionMarks([page('api')])).toEqual([]);
  });
});

describe('sheetHolderOf', () => {
  it('finds the section of a group, of a link, or the section itself', () => {
    expect(sheetHolderOf(sections, 'machines')).toBe('main');
    expect(sheetHolderOf(sections, 'dashboard')).toBe('main');
    expect(sheetHolderOf(sections, 'inner')).toBe('inner');
    expect(sheetHolderOf(sections, 'nothing')).toBeUndefined();
  });
});
