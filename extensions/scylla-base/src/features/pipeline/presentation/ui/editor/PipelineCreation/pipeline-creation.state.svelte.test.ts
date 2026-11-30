import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { installTestNavigator } from '@test/navigator.ts';
import { withQueryClient, withRegistry } from '@test/render.ts';
import { createPipelineCreation } from './pipeline-creation.state.svelte.ts';

const link = {
  projectId: 'project-1',
  provider: 'github',
  fullName: 'acme/api',
  defaultBranch: 'main',
};

let teardown: Array<() => void> = [];
let navigator: ReturnType<typeof installTestNavigator>;

const grant = (...permissions: Permission[]) =>
  permissionsStore.setState({
    permissions: {
      scopes: [
        { scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'restricted', permissions } },
      ],
    },
  });

const setUp = (search: string, linked: unknown = link) => {
  navigator = installTestNavigator({ pathname: '/acme/projects/project-1/create', search });
  const cache = withQueryClient();
  const getByProject = vi.fn(() => Promise.resolve(linked));
  teardown.push(
    navigator.restore,
    cache.restore,
    withRegistry({ integrations: { repositoryLinkRepository: { getByProject } } }),
  );
  let creation!: ReturnType<typeof createPipelineCreation>;
  teardown.push(
    $effect.root(() => {
      creation = createPipelineCreation(() => 'project-1');
    }),
  );
  return { creation, getByProject };
};

/** The query of the link resolves. */
const settled = async () => {
  await new Promise(resolve => setTimeout(resolve, 0));
  flushSync();
};

beforeEach(() => {
  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: 'acme' },
    project: { id: 'project-1', name: 'web' },
  });
  grant(Permission.CREATE_PIPELINE, Permission.MANAGE_TRIGGERS, Permission.READ_REPOSITORY_LINK);
});

afterEach(() => {
  teardown.forEach(restore => restore());
  teardown = [];
  permissionsStore.setState({ permissions: null });
});

const nodeIds = (script: string | undefined) =>
  (JSON.parse(script ?? '{}') as { nodes: { id: string }[] }).nodes.map(node => node.id);

describe('createPipelineCreation', () => {
  it('starts from the starter of the URL, its name and its nodes', () => {
    const { creation } = setUp('?starter=docker-image');

    expect(creation.starter).toBe('docker-image');
    expect(JSON.parse(creation.initialScript ?? '{}')).toMatchObject({ name: 'docker-image' });
    expect(nodeIds(creation.initialScript)).toEqual(['build', 'push']);
  });

  it('starts from a blank pipeline with no starter, or with a starter it does not know', () => {
    const { creation } = setUp('?starter=nightly');

    expect(creation.starter).toBeNull();
    expect(nodeIds(creation.initialScript)).toEqual(['welcome', 'example']);
  });

  it('writes a new starter in the URL at once when the draft has no change', () => {
    const { creation } = setUp('');

    creation.pick('deploy', false);
    flushSync();

    expect(navigator.navigate).toHaveBeenCalledWith(
      '/acme/projects/project-1/create?starter=deploy',
      {
        replace: true,
      },
    );
    expect(creation.starter).toBe('deploy');
    expect(creation.pending).toBeUndefined();
  });

  it('asks before a starter replaces a draft with changes, and keeps the draft on Cancel', () => {
    const { creation } = setUp('?starter=tests');

    creation.pick(null, true);
    expect(creation.pending).toBeNull();
    expect(navigator.navigate).not.toHaveBeenCalled();

    creation.cancel();
    expect(creation.pending).toBeUndefined();
    expect(creation.starter).toBe('tests');
  });

  it('replaces the draft once the user confirms, with the blank pipeline too', () => {
    const { creation } = setUp('?starter=tests');

    creation.pick(null, true);
    creation.confirm();
    flushSync();

    expect(navigator.navigate).toHaveBeenCalledWith('/acme/projects/project-1/create', {
      replace: true,
    });
    expect(creation.starter).toBeNull();
    expect(creation.pending).toBeUndefined();
  });

  it('opens the form of a push trigger after it creates the tests starter', async () => {
    const { creation } = setUp('?starter=tests');
    await settled();

    creation.leave({ id: 'pipeline-9', name: 'tests' });

    expect(navigator.navigate).toHaveBeenCalledWith(
      '/acme/projects/project-1/pipelines/pipeline-9/triggers/new?kind=push',
      undefined,
    );
    expect(contextStore.getState().pipeline).toMatchObject({ id: 'pipeline-9', name: 'tests' });
  });

  it('goes back to the project when the project has no linked repository', async () => {
    const { creation } = setUp('?starter=tests', null);
    await settled();

    creation.leave({ id: 'pipeline-9', name: 'tests' });

    expect(navigator.navigate).toHaveBeenCalledWith('/acme/projects/project-1', undefined);
  });

  it('goes back to the project for a member who cannot manage the triggers', async () => {
    grant(Permission.CREATE_PIPELINE, Permission.READ_REPOSITORY_LINK);
    const { creation } = setUp('?starter=tests');
    await settled();

    creation.leave({ id: 'pipeline-9', name: 'tests' });

    expect(navigator.navigate).toHaveBeenCalledWith('/acme/projects/project-1', undefined);
  });

  it('goes back to the project after a starter that runs by hand', async () => {
    const { creation } = setUp('?starter=deploy');
    await settled();

    creation.leave({ id: 'pipeline-9', name: 'deploy' });

    expect(navigator.navigate).toHaveBeenCalledWith('/acme/projects/project-1', undefined);
  });
});
