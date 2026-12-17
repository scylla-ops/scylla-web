import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findTooltip } from '@test/render.ts';
import { contextStore } from '@scylla/base-sdk';
import { createAppRouter, loadExtensions, setShellConfig } from '@scylla/core';
import { navigateTo, setAppNavigator, type ShellContributions } from '@scylla/core-sdk';
import { extensions } from '../extensions.ts';
import PanelStub from './PanelStub.fixture.svelte';
import ShellFrameWithPage from './ShellFrameWithPage.fixture.svelte';

const app = loadExtensions(extensions);

const project = '/acme/projects/00000000-0000-4000-8000-0000000000a1';
const pipeline = `${project}/pipelines/00000000-0000-4000-8000-0000000000c1`;
const job = `${pipeline}/jobs/00000000-0000-4000-8000-0000000000e1`;
const runner = '/acme/runners/00000000-0000-4000-8000-0000000000f1';

beforeEach(() => {
  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: 'acme' },
    project: { id: '00000000-0000-4000-8000-0000000000a1', name: 'Scylla' },
    pipeline: { id: '00000000-0000-4000-8000-0000000000c1', name: 'Nightly' },
  });
});

afterEach(() => {
  setAppNavigator(null);
  setShellConfig(null);
});

describe('the trail of the top bar that the modules of the extensions compose', () => {
  /**
   * What the trail needs, and no source that creates a query (links of the modules, end of the top
   * bar, footers). Each panel is a stub with no data.
   */
  const contributions: ShellContributions[] = app.shell.contributions.map(shell => ({
    breadcrumbParams: shell.breadcrumbParams,
    trailEntityIcons: shell.trailEntityIcons,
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

  /** The text of each crumb, in order. The icon root gives its hidden name. */
  const crumbs = () =>
    [...document.querySelectorAll('[data-slot="breadcrumb-item"]')].map(item =>
      item.textContent?.replace(/\s+/g, ' ').trim(),
    );
  const current = () =>
    document.querySelector('[data-slot="breadcrumb"] [aria-current="page"]')?.textContent?.trim();

  const pages: [string, string, string[]][] = [
    ['the pipelines of a project', project, ['Projects', 'Scylla', 'Pipelines']],
    ['the members of a project', `${project}/members`, ['Projects', 'Scylla', 'Members']],
    ['the secrets of a project', `${project}/secrets`, ['Projects', 'Scylla', 'Secrets']],
    ['a new pipeline', `${project}/create`, ['Projects', 'Scylla', 'Pipelines', 'New pipeline']],
    [
      'the edit page of a pipeline',
      `${project}/edit/00000000-0000-4000-8000-0000000000c1`,
      ['Projects', 'Scylla', 'Pipelines', 'Nightly'],
    ],
    ['a file pipeline', pipeline, ['Projects', 'Scylla', 'Pipelines', 'Nightly']],
    ['a job', job, ['Projects', 'Scylla', 'Pipelines', 'Nightly', 'Jobs', '#000000e1']],
    [
      'a new trigger',
      `${pipeline}/triggers/new`,
      ['Projects', 'Scylla', 'Pipelines', 'Nightly', 'Triggers', 'New trigger'],
    ],
    ['a new runner', '/acme/runners/new', ['Machines', 'Runners', 'New runner']],
    ['the connect step of a runner', `${runner}/connect`, ['Machines', 'Runners', 'New runner']],
    ['a package with no name yet', '/acme/marketplace/pnpm.node-ci', ['Marketplace', 'Browse', 'Package']],
    ['the runners', '/acme/runners', ['Machines', 'Runners']],
    ['the members of the workspace', '/acme/access/members', ['Access', 'Members']],
    ['the list of the projects', '/acme/projects', ['Projects', 'All projects']],
    ['the marketplace', '/acme/marketplace', ['Marketplace', 'Browse']],
    ['the settings', '/acme/settings', ['Settings', 'General']],
    ['the library', '/acme/library', ['Library']],
    ['the security of the account', '/acme/account/security', ['Account', 'Security']],
    ['the guided tours', '/acme/help/tours', ['Help', 'Guided tours']],
    ['the notifications', '/acme/notifications/inbox', ['Notifications', 'Inbox']],
  ];

  it.each(pages)('starts at the rail item on %s', async (_name, path, expected) => {
    await renderFrameAt(path);

    expect(crumbs()).toEqual(expected);
    expect(current()).toBe(expected.at(-1));
  });

  it('links the root to the first page of the rail item, and the project to its first page', async () => {
    await renderFrameAt(`${project}/members`);
    const trail = document.querySelector('[data-slot="breadcrumb"]') as HTMLElement;
    const hrefs = [...trail.querySelectorAll('a')].map(link => link.getAttribute('href'));

    expect(hrefs).toEqual(['/acme/projects', project]);
  });

  it('names a job by its short id, with its full id in a tooltip and no title', async () => {
    await renderFrameAt(job);
    const current = document.querySelector<HTMLElement>(
      '[data-slot="breadcrumb"] [aria-current="page"]',
    );

    expect(current?.querySelector('[title]')).toBeNull();
    await userEvent.hover(current as HTMLElement);
    expect(await findTooltip()).toHaveTextContent('Job #00000000-0000-4000-8000-0000000000e1');
  });

  it('gives the project crumb the box of its icon, a skeleton while the project is not read', async () => {
    await renderFrameAt(`${project}/members`);
    const box = document.querySelector('[data-slot="breadcrumb-entity-icon"]');

    expect(box?.closest('a')).toHaveTextContent('Scylla');
    expect(box?.querySelector('[data-slot="skeleton"]')).not.toBeNull();
  });

  it.each([
    ['/acme/account/security', 'Account'],
    ['/acme/help/tours', 'Help'],
    ['/acme/notifications/inbox', 'Notifications'],
  ])('gives the section with no rail item of %s the icon of its control', async (path, name) => {
    await renderFrameAt(path);
    const root = document.querySelector('[data-slot="breadcrumb-item"] a');

    expect(root).toHaveTextContent(name);
    expect(root?.querySelector('svg')).not.toBeNull();
  });
});
