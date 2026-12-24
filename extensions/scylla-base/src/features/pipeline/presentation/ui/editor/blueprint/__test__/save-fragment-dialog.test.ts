import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import type { FragmentEntity } from '@base/features/pipeline/domain/entities/fragment.entity.ts';
import type { PipelineNodeEntity } from '@base/features/pipeline/domain/entities/pipeline-node.entity.ts';
import PipelineBlueprint from '../PipelineBlueprint.svelte';

vi.mock('svelte-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const nodes: PipelineNodeEntity[] = [
  { id: 'build', deps: [], env: [], kind: 'script', shell: 'bash', script: 'make' },
];

const saved: FragmentEntity = {
  id: 'f1',
  workspaceId: 'ws-1',
  name: 'rust-ci',
  description: '',
  tags: [],
  author: { id: 'rem', name: 'Rem' },
  versions: [
    {
      number: 1,
      nodes,
      parameters: [],
      changes: [],
      author: { id: 'rem', name: 'Rem' },
      publishedAt: '2026-12-01T10:00:00Z',
    },
  ],
  favorite: false,
  usages: [],
};

let teardown: Array<() => void> = [];
let library: FragmentEntity[];
let list: ReturnType<typeof vi.fn<() => Promise<FragmentEntity[]>>>;
let create: ReturnType<typeof vi.fn<() => Promise<FragmentEntity>>>;
let onNodesChange: ReturnType<typeof vi.fn<(nodes: PipelineNodeEntity[]) => void>>;

beforeEach(() => {
  library = [];
  list = vi.fn(() => Promise.resolve(library));
  create = vi.fn(() => {
    library = [saved];
    return Promise.resolve(saved);
  });
  onNodesChange = vi.fn();
  contextStore.setState({ workspace: { id: 'ws-1', name: 'Acme', slug: 'acme' } });
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
  teardown = [
    withQueryClient().restore,
    withRegistry({
      pipeline: {
        nodeTemplateRepository: { list: () => Promise.resolve([]) },
        fragmentRepository: {
          list,
          create,
        },
      },
      user: {
        userRepository: {
          getMe: () => Promise.resolve({ id: 'rem', username: 'rem', displayName: 'Rem' }),
        },
      },
    }),
  ];
});

afterEach(() => {
  teardown.forEach(restore => restore());
  permissionsStore.setState({ permissions: null });
});

/** Opens the save dialog of the node of the graph, from the panel of the node. */
const openDialog = async () => {
  render(PipelineBlueprint, {
    nodes,
    pipelineName: 'nightly',
    linkable: true,
    onNodesChange,
    onLinksChange: vi.fn(),
  });
  const node = await waitFor(() => {
    const element = document.querySelector('.svelte-flow__node[data-id="build"]');
    expect(element).not.toBeNull();
    return element!;
  });
  await fireEvent.click(node);
  await fireEvent.click(await screen.findByText('Save to library'));
  return screen.findByRole('dialog', { name: 'Save to library' });
};

describe('SaveFragmentDialog in the blueprint', () => {
  it('keeps the dialog and its content on the page while it closes: it has its exit animation', async () => {
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('Name'), 'rust-ci');
    const text = dialog.textContent;

    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveAttribute('data-state', 'closed');
    expect(dialog.textContent).toBe(text);
    expect(within(dialog).getByLabelText('Name')).toHaveValue('rust-ci');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    // The form is still on the page at the click: Cancel must not send it.
    expect(create).not.toHaveBeenCalled();
  });

  it('keeps the texts of a new fragment after the save, when the library has it before the dialog is gone', async () => {
    const dialog = await openDialog();
    const text = () => dialog.textContent;
    await userEvent.type(within(dialog).getByLabelText('Name'), 'rust-ci');
    const save = within(dialog).getByRole('button', { name: 'Save v1' });
    await waitFor(() => expect(save).toBeEnabled());
    const before = text();
    const texts = new Set<string | null>();
    const observer = new MutationObserver(() => dialog.isConnected && texts.add(text()));
    observer.observe(dialog, { childList: true, subtree: true, characterData: true });

    await userEvent.click(save);

    await waitFor(() => expect(create).toHaveBeenCalledOnce());
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    observer.disconnect();
    expect([...texts].filter(other => other !== before)).toEqual([]);
    expect(onNodesChange).toHaveBeenCalled();
  });

  it('saves the tag that is typed, with no Enter', async () => {
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('Name'), 'rust-ci');
    const save = within(dialog).getByRole('button', { name: 'Save v1' });
    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.type(within(dialog).getByLabelText('Tags'), 'rust');

    await userEvent.click(save);

    await waitFor(() => expect(create).toHaveBeenCalledOnce());
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ tags: ['rust'] }));
  });

  it('says that the library did not load, then warns for a name that it has', async () => {
    list.mockRejectedValue(new Error('down'));
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('Name'), 'rust-ci');
    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('The library could not be loaded.');

    list.mockResolvedValue([saved]);
    await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }));

    expect(await within(dialog).findByText('rust-ci is in the library: saving publishes its version 2.')).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it('asks for a name, then for the new version of a name that the library has', async () => {
    list.mockResolvedValue([saved]);
    const dialog = await openDialog();
    const name = within(dialog).getByLabelText('Name');
    const save = within(dialog).getByRole('button', { name: 'Save v1' });
    await waitFor(() => expect(save).toBeEnabled());

    await userEvent.click(save);
    await waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveAccessibleDescription('Fill in this field.');

    await userEvent.type(name, 'rust-ci');
    const accept = await within(dialog).findByRole('checkbox', { name: /rust-ci is in the library/ });
    await userEvent.click(within(dialog).getByRole('button', { name: /v2/ }));
    await waitFor(() => expect(accept).toHaveFocus());
    expect(accept).toHaveAccessibleDescription('Accept the new version, or choose another name.');
    expect(create).not.toHaveBeenCalled();
  });

  it('lets the person save again after a save that failed', async () => {
    create.mockRejectedValueOnce(new Error('down'));
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('Name'), 'rust-ci');
    const save = within(dialog).getByRole('button', { name: 'Save v1' });
    await waitFor(() => expect(save).toBeEnabled());

    await userEvent.click(save);
    await waitFor(() => expect(create).toHaveBeenCalledOnce());
    await waitFor(() => expect(save).not.toHaveAttribute('aria-disabled'));
    await userEvent.click(save);

    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
