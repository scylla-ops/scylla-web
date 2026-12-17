// @vitest-environment node
import { describe, it, expect } from 'vitest';
import type { TrailCrumb } from '@scylla/core-sdk';
import { breadcrumbsFor, sidebarCrumbs, type BreadcrumbItem } from './breadcrumbs.ts';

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

  it('translates the label and the detail, and keeps the highlight as it is', () => {
    const trail: TrailCrumb[] = [
      {
        breadcrumb: ({ pipelineName }) => ({
          label: { id: 'Pipeline' },
          highlight: pipelineName,
          detail: { id: 'Jobs' },
        }),
        pathname: '/acme/projects/p1/pipelines/pl1/jobs',
      },
    ];

    expect(breadcrumbsFor(trail, { pipelineName: 'Nightly' }, translate)).toEqual([
      {
        label: 't:Pipeline',
        highlight: 'Nightly',
        detail: 't:Jobs',
        pathname: '/acme/projects/p1/pipelines/pl1/jobs',
      },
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
});

describe('sidebarCrumbs', () => {
  const project = '/acme/projects/p1';
  const projectTrail: BreadcrumbItem[] = [
    { label: 'Projects', pathname: '/acme/projects' },
    { label: 'storefront', pathname: project },
  ];
  const pipelines = { title: 'storefront', row: { title: 'Pipelines', href: project } };

  it('starts at the selected row on the first level of a project, with no title and no section', () => {
    expect(sidebarCrumbs(pipelines, projectTrail, project)).toEqual([
      { label: 'Pipelines', pathname: project },
    ]);
  });

  it('adds the route crumbs below the row on a deep page, with their highlight and detail', () => {
    const pathname = `${project}/pipelines/pl1/jobs`;
    const trail: BreadcrumbItem[] = [
      ...projectTrail,
      { label: 'Pipeline', highlight: 'deploy-staging', pathname: `${project}/pipelines/pl1` },
      { label: 'Jobs', pathname },
    ];

    expect(sidebarCrumbs(pipelines, trail, pathname)).toEqual([
      { label: 'Pipelines', pathname: project },
      { label: 'Pipeline', highlight: 'deploy-staging', pathname: `${project}/pipelines/pl1` },
      { label: 'Jobs', pathname },
    ]);
  });

  it('gives the row alone on the first level of a section', () => {
    const root = { title: 'Machines', row: { title: 'Runners', href: '/acme/runners' } };
    const trail: BreadcrumbItem[] = [
      { label: 'Machines', pathname: '/acme' },
      { label: 'Runners', pathname: '/acme/runners' },
    ];

    expect(sidebarCrumbs(root, trail, '/acme/runners')).toEqual([
      { label: 'Runners', pathname: '/acme/runners' },
    ]);
  });

  it('gives the row and the page below it on a deep page of a section', () => {
    const root = { title: 'Machines', row: { title: 'Runners', href: '/acme/runners' } };
    const trail: BreadcrumbItem[] = [
      { label: 'Machines', pathname: '/acme' },
      { label: 'Runners', pathname: '/acme/runners' },
      { label: 'Runner', highlight: 'builder-1', pathname: '/acme/runners/a1' },
    ];

    expect(sidebarCrumbs(root, trail, '/acme/runners/a1')).toEqual([
      { label: 'Runners', pathname: '/acme/runners' },
      { label: 'Runner', highlight: 'builder-1', pathname: '/acme/runners/a1' },
    ]);
  });

  it('gives the row of a module link at the path of the page, and no route crumb at its level', () => {
    const root = { title: 'Library', row: { title: 'build-rust', href: '/acme/library/f1' } };
    const trail: BreadcrumbItem[] = [
      { label: 'Library', pathname: '/acme/library' },
      { label: 'Fragment', highlight: 'build-rust', pathname: '/acme/library/f1' },
    ];

    expect(sidebarCrumbs(root, trail, '/acme/library/f1')).toEqual([
      { label: 'build-rust', pathname: '/acme/library/f1' },
    ]);
  });

  it('gives no crumb for a row that has the text of the title', () => {
    const root = { title: 'Library', row: { title: 'Library', href: '/acme/library' } };
    const trail: BreadcrumbItem[] = [{ label: 'Library', pathname: '/acme/library' }];

    expect(sidebarCrumbs(root, trail, '/acme/library')).toEqual([]);
  });

  it('keeps a deeper crumb that has the text of the title by its data', () => {
    const root = { title: 'Machines', row: { title: 'Runners', href: '/acme/runners' } };
    const trail: BreadcrumbItem[] = [
      { label: 'Runners', pathname: '/acme/runners' },
      { label: 'Machines', pathname: '/acme/runners/a1' },
    ];

    expect(sidebarCrumbs(root, trail, '/acme/runners/a1')).toEqual([
      { label: 'Runners', pathname: '/acme/runners' },
      { label: 'Machines', pathname: '/acme/runners/a1' },
    ]);
  });

  it('gives the name of a panel as the one crumb, with no route crumb', () => {
    const root = { title: 'Dashboard', panel: { name: 'Ops overview' } };
    const trail: BreadcrumbItem[] = [{ label: 'Dashboard', pathname: '/acme/dashboard' }];

    expect(sidebarCrumbs(root, trail, '/acme/dashboard')).toEqual([
      { label: 'Ops overview', pathname: '/acme/dashboard' },
    ]);
  });

  it('gives no crumb while a panel does not know its name yet', () => {
    const root = { title: 'Dashboard', panel: { name: undefined } };
    const trail: BreadcrumbItem[] = [{ label: 'Dashboard', pathname: '/acme/dashboard' }];

    expect(sidebarCrumbs(root, trail, '/acme/dashboard')).toEqual([]);
    expect(sidebarCrumbs({ ...root, panel: { name: '' } }, trail, '/acme/dashboard')).toEqual([]);
  });

  it('drops the route crumbs up to the title for a panel with no source of a name', () => {
    const root = { title: 'Board' };
    const trail: BreadcrumbItem[] = [
      { label: 'Board', pathname: '/acme/board' },
      { label: 'Week', pathname: '/acme/board/week' },
    ];

    expect(sidebarCrumbs(root, trail, '/acme/board/week')).toEqual([
      { label: 'Week', pathname: '/acme/board/week' },
    ]);
  });

  it('drops the crumbs up to the last one with the title when no row is selected', () => {
    const pathname = `${project}/unknown`;
    const trail: BreadcrumbItem[] = [
      ...projectTrail,
      { label: 'Unknown', pathname },
    ];

    expect(sidebarCrumbs({ title: 'storefront' }, trail, pathname)).toEqual([
      { label: 'Unknown', pathname },
    ]);
  });

  it('keeps all the trail when no row is selected and no crumb has the title', () => {
    const trail: BreadcrumbItem[] = [
      { label: 'Account', pathname: '/account' },
      { label: 'Security', pathname: '/account/security' },
    ];

    expect(sidebarCrumbs({ title: 'Settings' }, trail, '/account/security')).toEqual(trail);
  });

  it('does not take a page that only shares a string prefix with the row as below it', () => {
    const root = { title: 'Dashboard', row: { title: 'Overview', href: '/acme/dashboard' } };
    const trail: BreadcrumbItem[] = [
      { label: 'Dashboards', pathname: '/acme/dashboards' },
      { label: 'Board', pathname: '/acme/dashboards/1' },
    ];

    expect(sidebarCrumbs(root, trail, '/acme/dashboards/1')).toEqual([
      { label: 'Overview', pathname: '/acme/dashboard' },
    ]);
  });

  it('does not double the slash of a row at the root', () => {
    const root = { title: 'Home', row: { title: 'Start', href: '/' } };
    const trail: BreadcrumbItem[] = [
      { label: 'Start', pathname: '/' },
      { label: 'Welcome', pathname: '/welcome' },
    ];

    expect(sidebarCrumbs(root, trail, '/welcome')).toEqual([
      { label: 'Start', pathname: '/' },
      { label: 'Welcome', pathname: '/welcome' },
    ]);
  });

  it('shows two equal crumbs in a row once', () => {
    const root = { title: 'Machines', row: { title: 'Runners', href: '/acme/runners' } };
    const trail: BreadcrumbItem[] = [
      { label: 'Runners', pathname: '/acme/runners/a1' },
      { label: 'Runners', pathname: '/acme/runners/a1/logs' },
    ];

    expect(sidebarCrumbs(root, trail, '/acme/runners/a1/logs')).toEqual([
      { label: 'Runners', pathname: '/acme/runners' },
    ]);
  });
});
