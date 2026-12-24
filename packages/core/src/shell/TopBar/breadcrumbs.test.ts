// @vitest-environment node
import { describe, it, expect } from 'vitest';
import type { TrailCrumb } from '@scylla/core-sdk';
import type { LucideIcon } from '@scylla/ui';
import {
  breadcrumbsFor,
  currentIndex,
  trailFor,
  type BreadcrumbItem,
  type TrailItem,
  type TrailSource,
} from './breadcrumbs.ts';

const translate = (message: { id: string; message?: string }) =>
  `t:${message.message ?? message.id}`;

describe('breadcrumbsFor', () => {
  it('shows a text label as it is', () => {
    const trail: TrailCrumb[] = [
      { breadcrumb: ({ workspaceName }) => ({ label: workspaceName ?? '' }), pathname: '/acme' },
    ];

    expect(breadcrumbsFor(trail, { workspaceName: 'acme' }, translate)).toEqual([
      { label: 'acme', pathname: '/acme' },
    ]);
  });

  it('translates a descriptor label and tooltip, and keeps a text tooltip as it is', () => {
    const trail: TrailCrumb[] = [
      {
        breadcrumb: () => ({ label: { id: 'Jobs' }, tooltip: { id: 'All the jobs' } }),
        pathname: '/acme/jobs',
      },
      {
        breadcrumb: ({ jobId }) => ({ label: `#${jobId}`, tooltip: `Job #${jobId}` }),
        pathname: '/acme/jobs/j1',
      },
    ];

    expect(breadcrumbsFor(trail, { jobId: 'j1' }, translate)).toEqual([
      { label: 't:Jobs', tooltip: 't:All the jobs', pathname: '/acme/jobs' },
      { label: '#j1', tooltip: 'Job #j1', pathname: '/acme/jobs/j1' },
    ]);
  });

  it('stops at a crumb that gives null, and drops the ones after it', () => {
    const trail: TrailCrumb[] = [
      { breadcrumb: () => ({ label: 'Projects' }), pathname: '/acme/projects' },
      { breadcrumb: () => null, pathname: '/acme/projects/p1' },
      { breadcrumb: () => ({ label: 'Pipelines' }), pathname: '/acme/projects/p1/pipelines' },
    ];

    expect(breadcrumbsFor(trail, {}, translate)).toEqual([
      { label: 'Projects', pathname: '/acme/projects' },
    ]);
  });

  it('keeps the mark of a crumb whose page the person cannot open', () => {
    const trail: TrailCrumb[] = [
      { breadcrumb: () => ({ label: 'Nightly', locked: true }), pathname: '/acme/p1' },
    ];

    expect(breadcrumbsFor(trail, {}, translate)).toEqual([
      { label: 'Nightly', pathname: '/acme/p1', locked: true },
    ]);
  });

  it('puts a crumb with replacesParent in the place of the crumb before it', () => {
    const trail: TrailCrumb[] = [
      { breadcrumb: () => ({ label: 'Runners' }), pathname: '/acme/runners' },
      { breadcrumb: () => ({ label: 'builder-1' }), pathname: '/acme/runners/a1' },
      {
        breadcrumb: () => ({ label: 'New runner', replacesParent: true }),
        pathname: '/acme/runners/a1/connect',
      },
    ];

    expect(breadcrumbsFor(trail, {}, translate)).toEqual([
      { label: 'Runners', pathname: '/acme/runners' },
      { label: 'New runner', pathname: '/acme/runners/a1/connect' },
    ]);
  });
});

describe('trailFor', () => {
  const Glyph = (() => null) as unknown as LucideIcon;
  const runners = { title: 'Machines', href: '/acme/runners', icon: Glyph };
  const labels = (items: readonly TrailItem[]) => items.map(item => `${item.kind}:${item.label}`);

  it('starts at the root alone, with its glyph and the first page of the rail item', () => {
    expect(trailFor({ root: runners }, [], '/acme/runners')).toEqual([
      { kind: 'root', label: 'Machines', pathname: '/acme/runners', icon: Glyph },
    ]);
  });

  it('gives the root, then the selected row, then the route crumbs below the row by segments', () => {
    const source: TrailSource = { root: runners, row: { title: 'Runners', href: '/acme/runners' } };
    const route: BreadcrumbItem[] = [
      { label: 'Machines', pathname: '/acme' },
      { label: 'Runners', pathname: '/acme/runners' },
      { label: 'builder-1', pathname: '/acme/runners/a1' },
    ];

    const trail = trailFor(source, route, '/acme/runners/a1');

    expect(labels(trail)).toEqual(['root:Machines', 'page:Runners', 'route:builder-1']);
    expect(trail.map(item => item.pathname)).toEqual([
      '/acme/runners',
      '/acme/runners',
      '/acme/runners/a1',
    ]);
  });

  it('gives the entity of a section with within between the root and the page, with its icon', () => {
    const icon = () => ({ color: 'primary' });
    const project = '/acme/projects/p1';
    const source: TrailSource = {
      root: { title: 'Projects', href: '/acme/projects' },
      entity: { title: 'Prelude', href: project, icon },
      row: { title: 'Pipelines', href: project },
    };
    const route: BreadcrumbItem[] = [
      { label: 'Projects', pathname: '/acme/projects' },
      { label: 'Prelude', pathname: project },
      { label: 'Build-deploy', pathname: `${project}/pipelines/pl1` },
      { label: 'Jobs', pathname: `${project}/pipelines/pl1/jobs` },
      { label: '#a5ff80e2', tooltip: 'Job #j1', pathname: `${project}/pipelines/pl1/jobs/j1` },
    ];

    const trail = trailFor(source, route, `${project}/pipelines/pl1/jobs/j1`);

    expect(labels(trail)).toEqual([
      'root:Projects',
      'entity:Prelude',
      'page:Pipelines',
      'route:Build-deploy',
      'route:Jobs',
      'route:#a5ff80e2',
    ]);
    expect(trail[1]).toEqual({ kind: 'entity', label: 'Prelude', pathname: project, entityIcon: icon });
    expect(trail.at(-1)?.tooltip).toBe('Job #j1');
  });

  it('gives no page crumb when the row has the name of the root, thus the root is the current crumb', () => {
    const source: TrailSource = {
      root: { title: 'Library', href: '/acme/library' },
      row: { title: 'Library', href: '/acme/library' },
    };
    const route: BreadcrumbItem[] = [{ label: 'Library', pathname: '/acme/library' }];

    const trail = trailFor(source, route, '/acme/library');

    expect(labels(trail)).toEqual(['root:Library']);
    expect(currentIndex(source, trail)).toBe(0);
  });

  it('gives the route crumb below a row that has the name of the root', () => {
    const source: TrailSource = {
      root: { title: 'Library', href: '/acme/library' },
      row: { title: 'Library', href: '/acme/library' },
    };
    const route: BreadcrumbItem[] = [
      { label: 'Library', pathname: '/acme/library' },
      { label: 'build-rust', pathname: '/acme/library/f1' },
    ];

    expect(labels(trailFor(source, route, '/acme/library/f1'))).toEqual([
      'root:Library',
      'route:build-rust',
    ]);
  });

  it('gives the name of a panel after the root, with no route crumb', () => {
    const source: TrailSource = {
      root: { title: 'Dashboard', href: '/acme/dashboard' },
      panel: { name: 'Ops overview' },
    };
    const route: BreadcrumbItem[] = [{ label: 'Dashboard', pathname: '/acme/dashboard' }];

    const trail = trailFor(source, route, '/acme/dashboards/d1');

    expect(trail.at(-1)).toEqual({ kind: 'page', label: 'Ops overview', pathname: '/acme/dashboards/d1' });
    expect(currentIndex(source, trail)).toBe(1);
  });

  it('gives the root alone as a link while a panel does not know its name', () => {
    const source: TrailSource = {
      root: { title: 'Dashboard', href: '/acme/dashboard' },
      panel: { name: undefined },
    };

    const trail = trailFor(source, [{ label: 'Dashboard', pathname: '/acme/dashboard' }], '/acme/dashboard');

    expect(labels(trail)).toEqual(['root:Dashboard']);
    expect(currentIndex(source, trail)).toBe(-1);
    expect(currentIndex({ ...source, panel: { name: '' } }, trailFor({ ...source, panel: { name: '' } }, [], '/'))).toBe(-1);
  });

  it('gives the route crumbs after the last one with the name of the root when no row is selected', () => {
    const source: TrailSource = { root: { title: 'Board', href: '/acme/board' } };
    const route: BreadcrumbItem[] = [
      { label: 'Board', pathname: '/acme/board' },
      { label: 'Week', pathname: '/acme/board/week' },
    ];

    expect(labels(trailFor(source, route, '/acme/board/week'))).toEqual(['root:Board', 'route:Week']);
  });

  it('gives the route crumbs after the name of the entity when no row is selected', () => {
    const project = '/acme/projects/p1';
    const source: TrailSource = {
      root: { title: 'Projects', href: '/acme/projects' },
      entity: { title: 'Prelude', href: project },
    };
    const route: BreadcrumbItem[] = [
      { label: 'Projects', pathname: '/acme/projects' },
      { label: 'Prelude', pathname: project },
      { label: 'Unknown', pathname: `${project}/unknown` },
    ];

    expect(labels(trailFor(source, route, `${project}/unknown`))).toEqual([
      'root:Projects',
      'entity:Prelude',
      'route:Unknown',
    ]);
  });

  it('does not take a page that only shares a string prefix with the row as below it', () => {
    const source: TrailSource = {
      root: { title: 'Dashboard', href: '/acme/dashboard' },
      row: { title: 'Overview', href: '/acme/dashboard' },
    };
    const route: BreadcrumbItem[] = [
      { label: 'Dashboards', pathname: '/acme/dashboards' },
      { label: 'Board', pathname: '/acme/dashboards/1' },
    ];

    expect(labels(trailFor(source, route, '/acme/dashboards/1'))).toEqual([
      'root:Dashboard',
      'page:Overview',
    ]);
  });

  it('does not double the slash of a row at the root', () => {
    const source: TrailSource = {
      root: { title: 'Home', href: '/' },
      row: { title: 'Start', href: '/' },
    };
    const route: BreadcrumbItem[] = [
      { label: 'Start', pathname: '/' },
      { label: 'Welcome', pathname: '/welcome' },
    ];

    expect(labels(trailFor(source, route, '/welcome'))).toEqual([
      'root:Home',
      'page:Start',
      'route:Welcome',
    ]);
  });

  it('shows two equal crumbs in a row once, by their label', () => {
    const source: TrailSource = { root: runners, row: { title: 'Runners', href: '/acme/runners' } };
    const route: BreadcrumbItem[] = [
      { label: 'Runners', pathname: '/acme/runners/a1' },
      { label: 'Runners', pathname: '/acme/runners/a1/logs' },
    ];

    expect(labels(trailFor(source, route, '/acme/runners/a1/logs'))).toEqual([
      'root:Machines',
      'page:Runners',
    ]);
  });

  it('keeps a page crumb that has the name of the entity', () => {
    const project = '/acme/projects/p1';
    const source: TrailSource = {
      root: { title: 'Projects', href: '/acme/projects' },
      entity: { title: 'Secrets', href: project },
      row: { title: 'Secrets', href: `${project}/secrets` },
    };

    expect(labels(trailFor(source, [], `${project}/secrets`))).toEqual([
      'root:Projects',
      'entity:Secrets',
      'page:Secrets',
    ]);
  });

  describe('with a hidden root (a space)', () => {
    const admin = { title: 'Instance administration', href: '/admin/users' };

    it('starts with the page alone, as the current crumb', () => {
      const source: TrailSource = {
        root: admin,
        rootHidden: true,
        row: { title: 'Users', href: '/admin/users' },
      };
      const trail = trailFor(source, [{ label: 'Users', pathname: '/admin/users' }], '/admin/users');

      expect(labels(trail)).toEqual(['page:Users']);
      expect(currentIndex(source, trail)).toBe(0);
    });

    it('gives the page, then the route crumbs below it', () => {
      const source: TrailSource = {
        root: admin,
        rootHidden: true,
        row: { title: 'Roles', href: '/admin/roles' },
      };
      const route: BreadcrumbItem[] = [
        { label: 'Roles', pathname: '/admin/roles' },
        { label: 'Instance admin', pathname: '/admin/roles/instance-admin' },
      ];

      const trail = trailFor(source, route, '/admin/roles/instance-admin');

      expect(labels(trail)).toEqual(['page:Roles', 'route:Instance admin']);
      expect(trail[0].pathname).toBe('/admin/roles');
    });

    it('keeps a page that has the title of the root', () => {
      const source: TrailSource = {
        root: { title: 'Settings', href: '/admin/settings' },
        rootHidden: true,
        row: { title: 'Settings', href: '/admin/settings' },
      };

      expect(labels(trailFor(source, [], '/admin/settings'))).toEqual(['page:Settings']);
    });

    it('gives the route crumbs after the title of the root when no row is selected', () => {
      const source: TrailSource = { root: admin, rootHidden: true };
      const route: BreadcrumbItem[] = [
        { label: 'Instance administration', pathname: '/admin' },
        { label: 'Lost', pathname: '/admin/lost' },
      ];

      expect(labels(trailFor(source, route, '/admin/lost'))).toEqual(['route:Lost']);
      expect(trailFor(source, [], '/admin/lost')).toEqual([]);
    });
  });
});
