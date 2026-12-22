import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { cleanup, screen, within } from '@testing-library/svelte';
import { render, withQueryClient, withRegistry } from '@test/render.ts';
import { PermissionScope, permissionsStore } from '@platform/authz';
import type { TriggerEntity } from '@base/features/triggers/domain/entities/trigger.entity.ts';
import TriggersTable from './TriggersTable.svelte';

const trigger = (overrides: Partial<TriggerEntity> = {}): TriggerEntity => ({
  id: 'trigger-1',
  pipelineId: 'pipeline-1',
  name: 'The nightly build of the main branch',
  source: { kind: 'cron', expression: '0 0 * * *' },
  inputs: [],
  enabled: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  fromFile: false,
  ...overrides,
});

let restore: Array<() => void> = [];

beforeEach(() => {
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });
  restore = [withQueryClient().restore, withRegistry({ triggers: { triggerRepository: {} } })];
});

afterEach(() => {
  cleanup();
  restore.forEach(run => run());
  permissionsStore.setState({ permissions: null });
});

const show = (triggers: TriggerEntity[]) =>
  render(TriggersTable, { triggers, pipelineId: 'pipeline-1', pipelineName: 'build' });

describe('TriggersTable', () => {
  it('gives the whole name in its title: a long name ends with an ellipsis', () => {
    show([trigger()]);

    const name = screen.getByText('The nightly build of the main branch');
    expect(name).toHaveClass('truncate');
    expect(name).toHaveAttribute('title', 'The nightly build of the main branch');
  });

  it('names the menu after the trigger, and gives no action to a trigger of a pipeline file', () => {
    show([trigger(), trigger({ id: 'trigger-2', name: 'push', fromFile: true })]);

    const [, stored, file] = screen.getAllByRole('row');
    expect(
      within(stored).getByRole('button', { name: 'Actions for The nightly build of the main branch' }),
    ).toBeInTheDocument();
    expect(within(stored).getByRole('button', { name: 'Fire now' })).toBeInTheDocument();
    expect(within(file).queryByRole('button', { name: /^Actions for|^Fire/ })).toBeNull();
    expect(within(file).getByRole('switch', { name: 'Enable push' })).toBeDisabled();
  });
});
