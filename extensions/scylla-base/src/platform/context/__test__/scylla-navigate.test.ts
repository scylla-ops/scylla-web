import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { guardLeave } from '@scylla/core-sdk';
import { installTestNavigator } from '@test/navigator.ts';
import { contextStore } from '../context.store.ts';
import { openWorkspace, workspaceUrl, scyllaHref, scyllaNavigate } from '../scylla-navigate.ts';

let navigator: ReturnType<typeof installTestNavigator>;

beforeEach(() => {
  navigator = installTestNavigator();
  contextStore.setState({ workspace: { id: 'org-1', name: 'Acme Corp', slug: null } });
});

afterEach(() => navigator.restore());

describe('scyllaNavigate', () => {
  it('opens the page of a user in the active workspace', () => {
    scyllaNavigate.goToUser('user-2');

    expect(navigator.navigate).toHaveBeenCalledWith('/admin/users/user-2', undefined);
  });

  it('opens the account of the session in the active workspace', () => {
    scyllaNavigate.goToAccount();

    expect(navigator.navigate).toHaveBeenCalledWith('/acme-corp/account', undefined);
  });
});

describe('workspaceUrl', () => {
  it('gives the dashboard of any workspace by default, from its slug', () => {
    expect(workspaceUrl('beta-lab')).toBe('/beta-lab/dashboard');
  });

  it('gives another page of it on request', () => {
    expect(workspaceUrl('beta-lab', 'account')).toBe('/beta-lab/account');
  });
});

describe('the prefix of the URLs', () => {
  it('uses the slug of the workspace, not its name', () => {
    contextStore.setState({ workspace: { id: 'org-1', name: 'Acme Corp', slug: 'acme' } });
    scyllaNavigate.goToAccount();

    expect(navigator.navigate).toHaveBeenCalledWith('/acme/account', undefined);
  });
});

describe('openWorkspace', () => {
  const globex = { id: 'org-2', name: 'Globex', slug: 'globex' };
  const active = () => contextStore.getState().workspace.id;

  it('makes the workspace the active one and opens its page', () => {
    openWorkspace(globex, 'access/members');

    expect(contextStore.getState().workspace).toEqual(globex);
    expect(navigator.navigate).toHaveBeenCalledWith('/globex/access/members', undefined);
  });

  it('keeps the active workspace while the page asks about its draft, and when the person stays', () => {
    let leave = () => {};
    const stop = guardLeave(go => {
      leave = go;
      return true;
    });

    openWorkspace(globex);
    expect(active()).toBe('org-1');
    expect(navigator.navigate).not.toHaveBeenCalled();

    leave();
    expect(active()).toBe('org-2');
    expect(navigator.navigate).toHaveBeenCalledWith('/globex/dashboard', undefined);
    stop();
  });

  it('does nothing when its page is open already: the draft stays, with no question', () => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: '/acme/dashboard' });
    const guard = vi.fn(() => true);
    const stop = guardLeave(guard);

    openWorkspace({ id: 'org-1', name: 'Acme Corp', slug: 'acme' });

    expect(guard).not.toHaveBeenCalled();
    expect(navigator.navigate).not.toHaveBeenCalled();
    stop();
  });

  it('asks nothing when the page is replaced: its workspace is gone', () => {
    const guard = vi.fn(() => true);
    const stop = guardLeave(guard);

    openWorkspace(globex, 'dashboard', { replace: true });

    expect(guard).not.toHaveBeenCalled();
    expect(active()).toBe('org-2');
    stop();
  });
});

describe('scyllaHref', () => {
  beforeEach(() => {
    contextStore.setState({ workspace: { id: 'org-1', name: 'Acme Corp', slug: 'acme' } });
  });

  it('gives the pages of a project that the link names, not of the active one', () => {
    contextStore.getState().setProject('project-9', 'web');

    expect(scyllaHref.project('project-1')).toBe('/acme/projects/project-1');
    expect(scyllaHref.jobs('project-1', 'pipeline-1')).toBe(
      '/acme/projects/project-1/pipelines/pipeline-1/jobs',
    );
    expect(scyllaHref.triggers('project-1', 'pipeline-1')).toBe(
      '/acme/projects/project-1/pipelines/pipeline-1/triggers',
    );
  });

  it('opens a job on the logs of one node on request', () => {
    expect(scyllaHref.job('project-1', 'pipeline-1', 'job-1')).toBe(
      '/acme/projects/project-1/pipelines/pipeline-1/jobs/job-1',
    );
    expect(scyllaHref.job('project-1', 'pipeline-1', 'job-1', 'build app')).toBe(
      '/acme/projects/project-1/pipelines/pipeline-1/jobs/job-1?nodes=build%20app',
    );
  });

  it('gives the runners of the workspace', () => {
    expect(scyllaHref.runners()).toBe('/acme/runners');
    expect(scyllaHref.runner('runner-1')).toBe('/acme/runners/runner-1');
  });
});
