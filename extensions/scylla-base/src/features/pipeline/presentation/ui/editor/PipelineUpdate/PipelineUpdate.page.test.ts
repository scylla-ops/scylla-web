import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { flushSync } from 'svelte';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getQueryClient, holdsLeave } from '@scylla/core-sdk';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { installTestNavigator } from '@test/navigator.ts';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { PipelineRepository } from '@base/features/pipeline/domain/repository/pipeline.repository.ts';
import { SavePipelineUseCase } from '@base/features/pipeline/domain/use-cases/save-pipeline.use-case.ts';
import PipelineUpdatePage from './PipelineUpdate.page.svelte';

const loaded = {
  pipeline: {
    id: 'pipeline-1',
    projectId: 'project-1',
    name: 'nightly',
    nodes: [{ id: 'build', deps: [], env: [], kind: 'script', shell: 'bash', script: 'make' }],
  },
  layout: null,
  origin: { source: 'editor', filePath: '', fileErrorCount: 0 },
};

let teardown: Array<() => void> = [];

/** Svelte sets `inert` as a property, which jsdom does not reflect as an attribute. */
const isInert = (element: Element) => {
  for (let node: Element | null = element; node; node = node.parentElement) {
    if ((node as HTMLElement).inert) return true;
  }
  return false;
};

const renderPage = (
  getWithLayout: () => Promise<unknown>,
  edit: () => Promise<unknown> = () => new Promise(() => {}),
  setRunnerLabels: (id: string, labels: string[]) => Promise<unknown> = () => new Promise(() => {}),
  /** The link of the project, and more methods of the pipeline repository. */
  more: {
    link?: unknown;
    repository?: Record<string, unknown>;
    linksOf?: () => Promise<unknown>;
  } = {},
) => {
  const cache = withQueryClient();
  const pipelineRepository = { getWithLayout, edit, setRunnerLabels, ...more.repository };
  teardown = [
    cache.restore,
    withRegistry({
      pipeline: {
        pipelineRepository,
        savePipeline: new SavePipelineUseCase(pipelineRepository as unknown as PipelineRepository),
        nodeTemplateRepository: { list: () => Promise.resolve([]) },
        fragmentRepository: { list: () => Promise.resolve([]), linksOf: more.linksOf ?? (() => Promise.resolve([])) },
      },
      integrations: {
        repositoryLinkRepository: { getByProject: () => Promise.resolve(more.link ?? null) },
      },
    }),
  ];
  return render(PipelineUpdatePage, { pipelineId: 'pipeline-1' });
};

beforeEach(() =>
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  }),
);

afterEach(() => {
  teardown.forEach(restore => restore());
  contextStore.setState({ project: { id: null, name: null } });
});

/** Renames the pipeline in the header, then saves it. */
const renameAndSave = async () => {
  const name = await screen.findByDisplayValue('nightly');
  await userEvent.type(name, '-v2{Enter}');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
};

/** The router asks the leave guard at each navigation: the fake navigator records its answer. */
const recordLeaves = () => {
  const navigator = installTestNavigator({ pathname: '/acme/projects/project-1/edit/pipeline-1' });
  teardown.push(navigator.restore);
  const held: boolean[] = [];
  navigator.navigate.mockImplementation(() => {
    held.push(holdsLeave(vi.fn()));
  });
  return { navigator, held };
};

describe('PipelineUpdatePage', () => {
  it('shows the frame of the editor while the pipeline loads, with nothing to save', () => {
    renderPage(() => new Promise(() => {}));

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByRole('tab', { name: 'Scripting' })).toBeDisabled();
    expect(screen.queryByText('All changes saved')).not.toBeInTheDocument();
    expect(screen.queryByText('Add a node')).not.toBeInTheDocument();
  });

  it('shows a failed load inside the canvas, and loads again on Try again', async () => {
    const getWithLayout = vi
      .fn()
      .mockRejectedValueOnce(new ScyllaError('down', { code: 'UNAVAILABLE' }))
      .mockResolvedValueOnce(loaded);
    renderPage(getWithLayout);

    expect(
      await screen.findByRole('heading', { name: "We couldn't load the pipeline" }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByDisplayValue('nightly')).toBeInTheDocument();
    expect(getWithLayout).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('heading', { name: "We couldn't load the pipeline" })).not.toBeInTheDocument();
  });

  it.each([
    ['the pipeline', true],
    ['only its fragments', false],
  ])('gives the reason of the server one time, with no toast, when it refuses %s', async (_what, both) => {
    const report = vi.fn();
    const denied = () => Promise.reject(new ScyllaError('no', { code: 'PERMISSION_DENIED' }));
    const isDenied = (error: unknown) => ScyllaError.from(error).code === 'PERMISSION_DENIED';
    renderPage(both ? denied : () => Promise.resolve(loaded), undefined, undefined, {
      linksOf: denied,
    });
    getQueryClient().getQueryCache().subscribe(event => {
      if (event.type === 'updated' && event.action.type === 'error' && isDenied(event.action.error))
        report(event.query.observers.some(one => one.options.meta?.toastsLoadError));
    });

    await screen.findByRole('heading', { name: "We couldn't load the pipeline" });
    expect(screen.getAllByText("You don't have permission to do this")).toHaveLength(1);
    expect(screen.queryByText(/Check your connection/)).not.toBeInTheDocument();
    expect(report).not.toHaveBeenCalledWith(true);
  });

  it('keeps the side panel covered and inert until the graph is fitted', async () => {
    renderPage(() => Promise.resolve(loaded));

    expect(await screen.findByDisplayValue('nightly')).toBeInTheDocument();
    // jsdom measures nothing: Svelte Flow never fits the view, so the canvas stays not ready.
    const palette = await screen.findByText('Add a node');
    const canvas = await screen.findByRole('application', { name: 'Blueprint' });

    expect(isInert(palette)).toBe(true);
    expect(isInert(canvas)).toBe(true);
    expect(document.querySelector('[data-slot="canvas-curtain"]')).toBeInTheDocument();
  });

  it('puts the side panel under the canvas in a narrow blueprint, and right of it in a wide one', async () => {
    type Notify = (entries: Array<{ contentRect: { width: number } }>) => void;
    const observed: Array<{ element: Element; notify: Notify }> = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        readonly #notify: Notify;
        constructor(notify: Notify) {
          this.#notify = notify;
        }
        observe = (element: Element) => observed.push({ element, notify: this.#notify });
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
    renderPage(() => Promise.resolve(loaded));
    const separator = () => screen.getByRole('separator', { name: 'Resize panel' });
    /** The blueprint measures the box around its panes, not the viewport. */
    const resizeBlueprint = (width: number) => {
      const blueprint = separator().closest('[data-pane-group]')?.parentElement;
      for (const { element, notify } of observed) {
        if (element === blueprint) notify([{ contentRect: { width } }]);
      }
      flushSync();
    };

    expect(await screen.findByText('Add a node')).toBeInTheDocument();
    expect(separator()).toHaveAttribute('data-direction', 'horizontal');

    resizeBlueprint(390);
    expect(separator()).toHaveAttribute('data-direction', 'vertical');
    expect(screen.getByText('Add a node')).toBeInTheDocument();

    resizeBlueprint(1280);
    expect(separator()).toHaveAttribute('data-direction', 'horizontal');
  });

  it('keeps Export inert for a saved pipeline with a merge, and says why', async () => {
    const [build] = loaded.pipeline.nodes;
    renderPage(() =>
      Promise.resolve({
        ...loaded,
        pipeline: {
          ...loaded.pipeline,
          nodes: [build, { id: 'm', deps: [{ node: 'build' }], kind: 'merge' }],
        },
      }),
    );

    await screen.findByDisplayValue('nightly');
    const exportButton = screen.getByRole('button', { name: 'Export' });

    expect(exportButton).toHaveAttribute('aria-disabled', 'true');
    expect(exportButton).toHaveAccessibleDescription(
      'The saved pipeline has a switch, a merge or a node linked to an error output. A file cannot hold them yet.',
    );
  });

  it('opens the export of the file from a link of the merge rules, and names the key of the file', async () => {
    const exportFile = vi.fn(() =>
      Promise.resolve({ content: 'version = 1\n', path: '.scylla/pipelines/nightly.toml' }),
    );
    // The router gives the query string before the page reads it.
    const navigator = installTestNavigator({
      pathname: '/acme/projects/project-1/edit/pipeline-1',
      search: '?export=file',
    });
    renderPage(() => Promise.resolve(loaded), undefined, undefined, {
      repository: { exportFile },
    });
    teardown.push(navigator.restore);

    expect(await screen.findByRole('heading', { name: 'Export nightly' })).toBeInTheDocument();
    expect(
      await screen.findByText(
        'On the default branch, this file takes the key nightly: the file pipeline then sends the check scylla/nightly, and this Scylla pipeline stops sending it.',
      ),
    ).toBeInTheDocument();
  });

  it('refuses a name whose key a file of the repository has, in a project of files', async () => {
    const listFileKeys = vi.fn(() =>
      Promise.resolve([{ key: 'build', path: '.scylla/pipelines/build.yaml' }]),
    );
    renderPage(() => Promise.resolve(loaded), undefined, undefined, {
      link: { projectId: 'project-1', provider: 'github', pipelineSource: 'file' },
      repository: { listFileKeys },
    });
    await screen.findByDisplayValue('nightly');
    await waitFor(() => expect(listFileKeys).toHaveBeenCalledWith('project-1'));
    // The header builds the field again when the name of the document changes.
    const name = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Pipeline name' });
    /** Types `text` over the whole name. */
    const retype = (text: string) =>
      userEvent.type(name(), text, {
        initialSelectionStart: 0,
        initialSelectionEnd: name().value.length,
      });

    await retype('Build');

    expect(name()).toHaveAccessibleDescription(
      'The file .scylla/pipelines/build.yaml already uses the key build. Choose another name.',
    );
    await userEvent.keyboard('{Enter}');
    expect(name()).toHaveValue('Build');
    expect(name()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-disabled', 'true');

    await retype('Build 2{Enter}');
    expect(name()).toHaveValue('Build 2');
    expect(name()).not.toHaveAccessibleDescription();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('turns Save on as soon as the typed name is free, with the focus still in the field', async () => {
    const listFileKeys = vi.fn(() =>
      Promise.resolve([{ key: 'build', path: '.scylla/pipelines/build.yaml' }]),
    );
    renderPage(() => Promise.resolve(loaded), undefined, undefined, {
      link: { projectId: 'project-1', provider: 'github', pipelineSource: 'file' },
      repository: { listFileKeys },
    });
    await screen.findByDisplayValue('nightly');
    await waitFor(() => expect(listFileKeys).toHaveBeenCalledWith('project-1'));
    const name = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Pipeline name' });
    await userEvent.type(name(), 'Build', {
      initialSelectionStart: 0,
      initialSelectionEnd: name().value.length,
    });
    // The click on the off Save takes the focus from the field: the name `Build` is applied.
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(name()).toHaveValue('Build');

    await userEvent.type(name(), ' 2');

    expect(name()).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save' })).not.toHaveAttribute('aria-disabled');
  });

  it('reads no key of a file in a project with no link', async () => {
    const listFileKeys = vi.fn(() => Promise.resolve([]));
    renderPage(() => Promise.resolve(loaded), undefined, undefined, {
      repository: { listFileKeys },
    });

    await screen.findByDisplayValue('nightly');

    expect(listFileKeys).not.toHaveBeenCalled();
  });

  it('shows a name as unsaved while it is typed', async () => {
    renderPage(() => Promise.resolve(loaded));
    const name = await screen.findByDisplayValue('nightly');
    expect(screen.getByText('All changes saved')).toBeInTheDocument();

    await userEvent.type(name, '-v2');

    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });

  it('stays on the editor after a save, with no leave dialog and no unsaved status', async () => {
    contextStore.setState({ project: { id: 'project-1', name: 'web' } });
    const { navigator, held } = recordLeaves();
    let succeed: (pipeline: unknown) => void = () => {};
    // The saved pipeline is read again after the save: it has not come back yet.
    const getWithLayout = vi
      .fn()
      .mockResolvedValueOnce(loaded)
      .mockReturnValue(new Promise(() => {}));
    renderPage(getWithLayout, () => new Promise(resolve => (succeed = resolve)));

    await renameAndSave();
    expect(screen.getByText('Saving…')).toBeInTheDocument();
    succeed(loaded.pipeline);

    expect(await screen.findByText('All changes saved')).toBeInTheDocument();
    expect(navigator.navigate).not.toHaveBeenCalled();
    expect(held).toEqual([]);
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  describe('a save of a pipeline whose nodes run in a container and keep files', () => {
    const full = [
      {
        id: 'build',
        deps: [],
        workingDir: 'web',
        env: [{ key: 'MODE', kind: 'literal', value: 'ci' }],
        timeoutSeconds: 60,
        retries: 2,
        image: 'node:24',
        artifacts: ['dist', 'reports/**'],
        kind: 'script',
        shell: 'bash',
        script: 'make',
      },
      { id: 'test', deps: [{ node: 'build' }], env: [], image: 'rust:1.97', kind: 'exec', command: 'cargo', args: ['test'] },
    ];
    const openFull = () => {
      const edit = vi.fn((..._input: unknown[]) => new Promise(() => {}));
      renderPage(() => Promise.resolve({ ...loaded, pipeline: { ...loaded.pipeline, nodes: full } }), edit);
      return () => edit.mock.lastCall?.[1];
    };

    it('sends each node as it was after a rename of the pipeline', async () => {
      const savedNodes = openFull();

      await renameAndSave();

      expect(savedNodes()).toEqual(full);
    });

    it('changes only the field that was edited in the Scripting tab', async () => {
      const savedNodes = openFull();
      await screen.findByDisplayValue('nightly');

      await userEvent.click(screen.getByRole('tab', { name: 'Scripting' }));
      await userEvent.type(await screen.findByDisplayValue('web'), '/app');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      expect(savedNodes()).toEqual([{ ...full[0], workingDir: 'web/app' }, full[1]]);
    });

    it('does not save a wrong path of a file to keep, and sends the paths once it is right', async () => {
      const savedNodes = openFull();
      await screen.findByDisplayValue('nightly');
      const save = () => screen.getByRole('button', { name: 'Save' });

      await userEvent.click(screen.getByRole('tab', { name: 'Scripting' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Add a path' }));
      await userEvent.keyboard('/tmp/app');

      expect(save()).toBeDisabled();
      // The only alert is the one of the header: the field says the reason, not the panel.
      expect(screen.getByRole('alert')).toHaveTextContent('Fix these nodes before you save: build');
      await userEvent.click(save());
      expect(savedNodes()).toBeUndefined();

      const added = screen.getByRole('textbox', { name: 'Path 3' });
      await userEvent.clear(added);
      await userEvent.type(added, 'tmp/app');
      await userEvent.click(save());

      expect(savedNodes()).toEqual([
        { ...full[0], artifacts: ['dist', 'reports/**', 'tmp/app'] },
        full[1],
      ]);
    });
  });

  it('keeps the leave guard after a failed save, and tells the conflict in the words of the app', async () => {
    contextStore.setState({ project: { id: 'project-1', name: 'web' } });
    const { navigator } = recordLeaves();
    renderPage(
      () => Promise.resolve(loaded),
      () =>
        Promise.reject(
          new ScyllaError('the pipeline changed: read it again', { code: 'ABORTED', raw: true }),
        ),
    );

    await renameAndSave();

    expect(
      await screen.findByText(
        'Someone else changed this item in the meantime. Check the latest version and try again.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('the pipeline changed: read it again')).not.toBeInTheDocument();
    expect(navigator.navigate).not.toHaveBeenCalled();
    expect(holdsLeave(vi.fn())).toBe(true);
    const prompt = await screen.findByRole('alertdialog');
    expect(prompt).toHaveTextContent('Leave without saving?');
    expect(within(prompt).getByRole('button', { name: 'Stay' })).toHaveAttribute(
      'data-dialog-dismiss',
    );
  });

  it('saves the runner labels at once, apart from the nodes', async () => {
    const setRunnerLabels = vi.fn((_id: string, labels: string[]) =>
      Promise.resolve({ ...loaded.pipeline, runnerLabels: labels }),
    );
    const labelled = { ...loaded, pipeline: { ...loaded.pipeline, runnerLabels: ['deploy'] } };
    const edit = vi.fn(() => new Promise(() => {}));
    renderPage(() => Promise.resolve(labelled), edit, setRunnerLabels);
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /Runner labels/ }));
    // jsdom leaves the floating layer `visibility: hidden`, and a hidden field has no name.
    const field = await screen.findByPlaceholderText('deploy');
    // The caret goes to the new label, not to the remove button of the first label.
    await waitFor(() => expect(field).toHaveFocus());
    await user.type(field, 'linux{Enter}');
    await user.click(await findFloating('button', 'Save labels'));

    await waitFor(() =>
      expect(setRunnerLabels).toHaveBeenCalledWith('pipeline-1', ['deploy', 'linux']),
    );
    expect(await screen.findByRole('button', { name: /Runner labels 2/ })).toBeInTheDocument();
    expect(edit).not.toHaveBeenCalled();
  });

  it('sends a file pipeline to its read-only page: its file changes in the repository', async () => {
    const navigator = installTestNavigator({
      pathname: '/acme/projects/project-1/edit/pipeline-1',
    });
    teardown.push(navigator.restore);
    renderPage(() =>
      Promise.resolve({
        ...loaded,
        origin: { source: 'file', filePath: '.scylla/pipeline.toml', fileErrorCount: 0 },
      }),
    );

    await vi.waitFor(() =>
      expect(navigator.navigate).toHaveBeenCalledWith('../../pipelines/pipeline-1', {
        replace: true,
      }),
    );
  });
});
