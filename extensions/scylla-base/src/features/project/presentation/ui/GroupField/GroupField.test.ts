import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { getQueryClient } from '@scylla/core-sdk';
import { findFloating, render, withQueryClient, withRegistry } from '@test/render.ts';
import GroupField from './GroupField.svelte';

const GROUPS = [
  { id: 'g-1', workspaceId: 'org-1', name: 'Deploys', color: 'chart-3' },
  { id: 'g-2', workspaceId: 'org-1', name: 'Backend' },
];
const FAILED = "We couldn't load the groups";

let list: ReturnType<typeof vi.fn>;
let teardown: Array<() => void> = [];

const show = (
  value: { kind: 'none' } | { kind: 'group'; id: string } = { kind: 'group', id: 'g-1' },
) => {
  const onchange = vi.fn();
  render(GroupField, { workspaceId: 'org-1', value, onchange });
  return { onchange, trigger: screen.getByLabelText('Group') };
};

const openList = async (trigger: HTMLElement) => {
  await userEvent.click(trigger);
  return findFloating('listbox');
};

beforeEach(() => {
  list = vi.fn().mockResolvedValue(GROUPS);
  teardown = [
    withQueryClient().restore,
    withRegistry({ project: { projectGroupRepository: { list } } }),
  ];
});
afterEach(() => teardown.forEach(restore => restore()));

describe('GroupField', () => {
  it('says that the groups load, never an empty name', async () => {
    list.mockReturnValue(new Promise(() => {}));
    const { trigger } = show();

    expect(trigger).toHaveTextContent('Loading…');
    expect(await openList(trigger)).toHaveTextContent('Loading…');
  });

  it('says on the trigger and in the list that the groups did not load, and reads again at each opening', async () => {
    list.mockRejectedValue(new Error('raw text'));
    const { trigger, onchange } = show();
    await waitFor(() => expect(trigger).toHaveTextContent(FAILED));
    expect(list).toHaveBeenCalledTimes(1);

    expect(await openList(trigger)).toHaveTextContent(FAILED);
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    await userEvent.keyboard('{Escape}');

    list.mockResolvedValue(GROUPS);
    const groups = await openList(trigger);

    expect(await within(groups).findByText('Backend')).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(3);
    expect(trigger).toHaveTextContent('Deploys');
    expect(groups).not.toHaveTextContent(FAILED);
    // The group of the project is the same all the time.
    expect(onchange).not.toHaveBeenCalled();
  });

  it('keeps "No group" on the trigger, which is true with no list', async () => {
    list.mockRejectedValue(new Error('raw text'));
    const { trigger } = show({ kind: 'none' });

    expect(trigger).toHaveTextContent('No group');
    expect(await openList(trigger)).toHaveTextContent(FAILED);
  });

  it('keeps the groups when a refresh fails, and does not read them at each opening', async () => {
    const { trigger } = show();
    await waitFor(() => expect(trigger).toHaveTextContent('Deploys'));
    list.mockRejectedValue(new Error('raw text'));
    await getQueryClient().refetchQueries();
    expect(list).toHaveBeenCalledTimes(2);

    expect(trigger).toHaveTextContent('Deploys');
    const groups = await openList(trigger);
    expect(within(groups).getByText('Backend')).toBeInTheDocument();
    expect(groups).not.toHaveTextContent(FAILED);
    expect(list).toHaveBeenCalledTimes(2);
  });
});
