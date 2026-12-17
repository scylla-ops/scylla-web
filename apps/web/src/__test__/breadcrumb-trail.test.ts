import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import { contextStore } from '@scylla/base-sdk';
import { ShellBreadcrumbs, createAppRouter, loadExtensions, setShellConfig } from '@scylla/core';
import { navigateTo, setAppNavigator, type ShellContributions } from '@scylla/core-sdk';
import { extensions } from '../extensions.ts';
import PanelStub from './PanelStub.fixture.svelte';
import ShellFrameWithPage from './ShellFrameWithPage.fixture.svelte';

const app = loadExtensions(extensions);

const membersPath = '/acme/projects/00000000-0000-4000-8000-0000000000a1/members';
/** The list of the projects, the project, then the page. The top bar shows the workspace apart. */
const TRAIL = ['Projects', 'Scylla', 'Members'];

const trail = () => screen.getAllByRole('listitem').map(item => item.textContent?.trim());

const renderTrailAt = async (path: string) => {
  setAppNavigator(createAppRouter(app.router));
  navigateTo(path);
  render(ShellBreadcrumbs, { contributions: app.shell.contributions });
  await expect.poll(() => window.location.pathname).toBe(path);
};

beforeEach(() => {
  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: 'acme' },
    project: { id: '00000000-0000-4000-8000-0000000000a1', name: 'Scylla' },
    pipeline: { id: '00000000-0000-4000-8000-0000000000c1', name: 'Nightly' },
  });
});

afterEach(() => setAppNavigator(null));

describe('the breadcrumb trail that the modules of the extensions compose', () => {
  it('ends on the members of a project', async () => {
    await renderTrailAt(membersPath);

    expect(trail()).toEqual(TRAIL);
  });

  it('names the pipeline of a job one time, before its jobs', async () => {
    await renderTrailAt('/acme/projects/00000000-0000-4000-8000-0000000000a1/pipelines/00000000-0000-4000-8000-0000000000c1/jobs/00000000-0000-4000-8000-0000000000e1');

    expect(trail()).toEqual(['Projects', 'Scylla', 'Pipeline Nightly', 'Jobs', 'Job #00000000-0000-4000-8000-0000000000e1']);
  });

  it('names the pipeline of a new trigger one time, before its triggers', async () => {
    await renderTrailAt('/acme/projects/00000000-0000-4000-8000-0000000000a1/pipelines/00000000-0000-4000-8000-0000000000c1/triggers/new');

    expect(trail()).toEqual(['Projects', 'Scylla', 'Pipeline Nightly', 'Triggers', 'New trigger']);
  });

  it('gives the full id of the current crumb, which can be cut, on a hover', async () => {
    await renderTrailAt('/acme/projects/00000000-0000-4000-8000-0000000000a1/pipelines/00000000-0000-4000-8000-0000000000c1/jobs/00000000-0000-4000-8000-0000000000e1');

    expect(screen.getByTitle('#00000000-0000-4000-8000-0000000000e1').textContent).toBe('#00000000-0000-4000-8000-0000000000e1');
  });
});

describe('the crumbs of the top bar of a large screen, below the second sidebar', () => {
  const project = '/acme/projects/00000000-0000-4000-8000-0000000000a1';
  const pipeline = '00000000-0000-4000-8000-0000000000c1';

  /**
   * What the crumbs need, and no source that creates a query (links of the modules, end of the top
   * bar, footers). Each panel is a stub with no data.
   */
  const contributions: ShellContributions[] = app.shell.contributions.map(shell => ({
    breadcrumbParams: shell.breadcrumbParams,
    linkParams: shell.linkParams,
    secondSidebarPanelCrumbs: shell.secondSidebarPanelCrumbs,
    secondSidebarPanels:
      shell.secondSidebarPanels &&
      Object.fromEntries(Object.keys(shell.secondSidebarPanels).map(id => [id, PanelStub])),
  }));

  const renderFrameAt = async (path: string) => {
    setShellConfig({ ...app.shell, access: undefined, contributions });
    setAppNavigator(createAppRouter(app.router));
    navigateTo(path);
    await expect.poll(() => window.location.pathname).toBe(path);
    render(ShellFrameWithPage, { frame: app.router.shell as never });
  };

  const crumbs = () =>
    [...document.querySelectorAll('[data-slot="breadcrumb-item"]')].map(item =>
      item.textContent?.replace(/\s+/g, ' ').trim(),
    );
  const title = () => document.querySelector('aside[data-slot="sidebar"] h2')?.textContent?.trim();

  afterEach(() => setShellConfig(null));

  const pages: [string, string, string[]][] = [
    ['the pipelines of a project', project, ['Pipelines']],
    ['the edit page of a pipeline', `${project}/edit/${pipeline}`, ['Pipelines', 'Pipeline Nightly - Edit']],
    ['the members of a project', `${project}/members`, ['Members']],
    ['the runners', '/acme/runners', ['Runners']],
    ['the members of the workspace', '/acme/access/members', ['Members']],
    ['the list of the projects', '/acme/projects', ['All projects']],
    ['the marketplace', '/acme/marketplace', ['Browse']],
    ['the settings', '/acme/settings', ['General']],
    ['the library', '/acme/library', []],
    ['the security of the account', '/acme/account/security', ['Security']],
    ['the guided tours', '/acme/help/tours', ['Guided tours']],
    ['the notifications', '/acme/notifications/inbox', ['Inbox']],
  ];

  it.each(pages)('start at the selected row on %s', async (_name, path, expected) => {
    await renderFrameAt(path);

    expect(title()).toBeTruthy();
    expect(crumbs()).toEqual(expected);
    if (expected.length === 0) {
      expect(document.querySelector('[data-slot="breadcrumb"]')).toBeNull();
    }
  });

  it.each(pages)('never repeat the title of the second sidebar on %s', async (_name, path) => {
    await renderFrameAt(path);

    expect(crumbs()).not.toContain(title());
    if (path.startsWith(project)) {
      expect(title()).toBe('Scylla');
      expect(crumbs()).not.toContain('Projects');
    }
  });
});
