import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { expectNoLayoutShift } from '@test/layout.ts';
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

  it('lets the person save again after a save that failed', async () => {
    create.mockRejectedValueOnce(new Error('down'));
    const dialog = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('Name'), 'rust-ci');
    const save = within(dialog).getByRole('button', { name: 'Save v1' });
    await waitFor(() => expect(save).toBeEnabled());

    await userEvent.click(save);
    await waitFor(() => expect(create).toHaveBeenCalledOnce());
    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);

    await waitFor(() => expect(create).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('keeps the room of three lines under the name, and never cuts an issue', async () => {
    const dialog = await openDialog();
    const name = within(dialog).getByLabelText('Name');
    const hint = document.getElementById(name.getAttribute('aria-describedby')!)!;
    expect(hint).toHaveClass('min-h-12');
    expect(hint).toHaveTextContent('');
    expect(hint).not.toHaveAttribute('title');

    await expectNoLayoutShift(() => userEvent.type(name, 'rust-ci'), hint, { checkContent: false });
    expect(hint).toHaveTextContent('rust-ci');
    expect(hint).toHaveAttribute('title', hint.textContent);
    expect(name).toHaveAttribute('aria-invalid', 'false');

    await expectNoLayoutShift(() => userEvent.type(name, ' !'), hint, { checkContent: false });
    const issue = hint.querySelector('.text-destructive')!;
    expect(issue.textContent?.trim()).toBe(hint.textContent?.trim());
    expect(hint.outerHTML).not.toMatch(/line-clamp|truncate/);
    expect(hint).toHaveAttribute('title', hint.textContent);
    expect(name).toHaveAttribute('aria-invalid', 'true');
  });

  it('keeps one box for the text on the linked block, whatever the length of the name', async () => {
    const dialog = await openDialog();
    const name = within(dialog).getByLabelText('Name');
    const detail = dialog.querySelector<HTMLElement>('[data-part="replace-detail"]')!;
    expect(detail).toHaveClass('min-h-15', 'line-clamp-3', 'sm:min-h-10', 'sm:line-clamp-2');

    await expectNoLayoutShift(() => userEvent.type(name, 'notify-team-on-failure'), detail, {
      checkContent: false,
      align: 'end',
    });

    expect(detail).toHaveTextContent('The node becomes one notify-team-on-failure block');
    expect(detail).toHaveAttribute('title', detail.textContent?.trim());
  });
});
