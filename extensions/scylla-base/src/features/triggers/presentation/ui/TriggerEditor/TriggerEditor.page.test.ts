import { onlineManager } from '@tanstack/query-core';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { holdsLeave } from '@scylla/core-sdk';
import { Permission, PermissionScope, permissionsStore } from '@platform/authz';
import { contextStore } from '@platform/context';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import { formActions, headerActions } from '@test/form-actions.ts';
import { installTestNavigator } from '@test/navigator.ts';
import { findFloating, focusSettled, render, withQueryClient, withRegistry } from '@test/render.ts';
import type { TriggersRepository } from '@base/features/triggers/domain/repository/triggers.repository.ts';
import type { TriggerEntity } from '@base/features/triggers/domain/entities/trigger.entity.ts';
import {
  convertCronToLocal,
  convertCronToUTC,
} from '@base/features/triggers/presentation/mappers/cron-timezone.mapper.ts';
import TriggerEditorPage from './TriggerEditor.page.svelte';

const trigger = (overrides: Partial<TriggerEntity> = {}): TriggerEntity => ({
  id: 'trigger-1',
  pipelineId: 'pipeline-1',
  name: 'nightly',
  source: { kind: 'cron', expression: '0 9 * * *' },
  inputs: [],
  enabled: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  fromFile: false,
  ...overrides,
});

const LIST_PATH = '/acme/projects/project-1/pipelines/pipeline-1/triggers';

let listByPipelineId: ReturnType<typeof vi.fn>;
let create: ReturnType<typeof vi.fn>;
let update: ReturnType<typeof vi.fn>;
let getByProject: ReturnType<typeof vi.fn>;
let getWithLayout: ReturnType<typeof vi.fn>;

const withOrigin = (source: 'editor' | 'file') => ({
  pipeline: { id: 'pipeline-1', name: 'build', nodes: [] },
  layout: null,
  origin: {
    source,
    filePath: source === 'file' ? '.scylla/pipelines/build.toml' : '',
    fileErrorCount: 0,
  },
});

let cache: ReturnType<typeof withQueryClient>;
let restoreRegistry: () => void;
let navigator: ReturnType<typeof installTestNavigator>;

beforeEach(() => {
  listByPipelineId = vi.fn().mockResolvedValue([trigger()]);
  create = vi.fn().mockResolvedValue({ trigger: trigger() });
  update = vi.fn().mockResolvedValue(trigger());
  getByProject = vi.fn().mockResolvedValue(null);
  getWithLayout = vi.fn().mockResolvedValue(withOrigin('editor'));

  cache = withQueryClient();
  restoreRegistry = withRegistry({
    triggers: {
      triggersRepository: { listByPipelineId, create, update } as unknown as TriggersRepository,
    },
    integrations: { repositoryLinkRepository: { getByProject } },
    pipeline: { pipelineRepository: { getWithLayout } },
  });
  navigator = installTestNavigator({ pathname: `${LIST_PATH}/new` });
  contextStore.setState({
    workspace: { id: 'org-1', name: 'Acme', slug: null },
    project: { id: 'project-1', name: 'Web' },
    pipeline: { id: 'pipeline-1', name: 'build' },
  });
});

afterEach(() => {
  cache.restore();
  restoreRegistry();
  navigator.restore();
  permissionsStore.setState({ permissions: null });
});

/** The link of the project can be read only with a permission. */
const allowEverything = () =>
  permissionsStore.setState({
    permissions: {
      scopes: [{ scope: PermissionScope.SYSTEM, scopeId: '', access: { kind: 'fullControl' } }],
    },
  });

const linkOn = (provider: 'github' | 'gitlab') => ({
  projectId: 'project-1',
  provider,
  fullName: 'acme/api',
  webUrl: 'https://github.com/acme/api',
});

const chooseKind = async (label: string) => {
  await userEvent.click(screen.getByLabelText('Type'));
  await userEvent.click(await findFloating('option', label));
};

const chooseHour = async (hour: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: 'Hour' }));
  await userEvent.click(await findFloating('option', hour));
};

const schedule = () => screen.getByRole('region', { name: 'Schedule' });

const props = (overrides: Record<string, unknown> = {}) => ({
  pipelineId: 'pipeline-1',
  projectId: 'project-1',
  ...overrides,
});

const submitButton = (name: 'Create' | 'Save') => screen.getByRole('button', { name });

describe('TriggerEditorPage — create mode', () => {
  it('lays the form out as titled sections on a page, not in a dialog', async () => {
    render(TriggerEditorPage, props());

    expect(
      await screen.findByRole('heading', { level: 1, name: 'New trigger' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'General' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Schedule' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Inputs' })).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(screen.getByLabelText('Type')).toBeInTheDocument();
    expect(listByPipelineId).not.toHaveBeenCalled();
  });

  it('shows each wrong field on Create, focuses the first one and sends nothing', async () => {
    render(TriggerEditorPage, props());
    await focusSettled();
    await userEvent.click(screen.getByRole('radio', { name: /custom/i }));
    await userEvent.clear(screen.getByRole('textbox', { name: 'Custom' }));

    await userEvent.click(submitButton('Create'));

    const name = screen.getByLabelText('Name');
    await vi.waitFor(() => expect(name).toHaveFocus());
    expect(name).toHaveAccessibleDescription('Fill in this field.');
    expect(screen.getByRole('textbox', { name: 'Custom' })).toHaveAccessibleDescription(
      /^Write a cron expression of 5 fields/,
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('sends one call for a double click on Create, or for Enter while the call runs', async () => {
    create.mockReturnValue(new Promise(() => {}));
    render(TriggerEditorPage, props());
    await focusSettled();
    await userEvent.type(screen.getByLabelText('Name'), 'nightly');

    await userEvent.dblClick(submitButton('Create'));
    await userEvent.click(submitButton('Create'));

    expect(create).toHaveBeenCalledOnce();
    expect(submitButton('Create')).toHaveAttribute('aria-disabled', 'true');
    expect(submitButton('Create')).toHaveFocus();
  });

  it('refuses to render without the route parameters it needs', () => {
    render(TriggerEditorPage, {});

    expect(screen.getByText('Pipeline ID is missing')).toBeInTheDocument();
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
  });

  it('creates a cron trigger with the name and schedule that were entered, then goes back to the list', async () => {
    render(TriggerEditorPage, props());
    await focusSettled();

    await userEvent.type(screen.getByLabelText('Name'), 'nightly-build');
    await userEvent.click(submitButton('Create'));

    await vi.waitFor(() => expect(create).toHaveBeenCalled());
    const [pipelineId, draft] = create.mock.calls[0];
    expect(pipelineId).toBe('pipeline-1');
    expect(draft.name).toBe('nightly-build');
    expect(draft.source.kind).toBe('cron');
    await vi.waitFor(() => expect(navigator.navigate).toHaveBeenCalledWith(LIST_PATH, undefined));
  });

  it('asks before a navigation while the form holds a value, not after the creation', async () => {
    render(TriggerEditorPage, props());
    await focusSettled();
    expect(holdsLeave(vi.fn())).toBe(false);
    await userEvent.type(screen.getByLabelText('Name'), 'nightly-build');
    expect(holdsLeave(vi.fn())).toBe(true);
    await userEvent.click(await screen.findByRole('button', { name: 'Stay' }));

    await userEvent.click(submitButton('Create'));
    await vi.waitFor(() => expect(navigator.navigate).toHaveBeenCalled());
    expect(holdsLeave(vi.fn())).toBe(false);
  });

  it('reveals a webhook secret once, and goes back to the list when it is closed', async () => {
    create.mockResolvedValue({ trigger: trigger({ name: 'hook' }), webhookSecret: 'whsec-once' });
    render(TriggerEditorPage, props());
    await focusSettled();

    await userEvent.type(screen.getByLabelText('Name'), 'hook');
    await userEvent.click(submitButton('Create'));

    expect(await screen.findByText('whsec-once')).toBeInTheDocument();
    expect(navigator.navigate).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: /reveal/i }));
    await userEvent.click(screen.getByRole('button', { name: /done/i }));

    await vi.waitFor(() => expect(navigator.navigate).toHaveBeenCalledWith(LIST_PATH, undefined));
    expect(screen.queryByText('whsec-once')).not.toBeInTheDocument();
  });

  it('stays on the page when the create was refused, so the entry is not lost', async () => {
    create.mockRejectedValue(new Error('denied'));
    render(TriggerEditorPage, props());
    await focusSettled();

    await userEvent.type(screen.getByLabelText('Name'), 'hook');
    await userEvent.click(submitButton('Create'));

    await vi.waitFor(() => expect(create).toHaveBeenCalled());
    expect(navigator.navigate).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Name')).toHaveValue('hook');
  });

  it('starts on the kind that the link names, as the panel of the start node opens it', async () => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: `${LIST_PATH}/new`, search: '?kind=webhook' });
    render(TriggerEditorPage, props());

    expect(await screen.findByRole('region', { name: 'Webhook' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Schedule' })).not.toBeInTheDocument();
  });

  it('starts on a schedule when the link names no known kind', async () => {
    navigator.restore();
    navigator = installTestNavigator({ pathname: `${LIST_PATH}/new`, search: '?kind=ftp' });
    render(TriggerEditorPage, props());

    expect(await screen.findByRole('region', { name: 'Schedule' })).toBeInTheDocument();
  });

  it('swaps the schedule builder for the signature hint when the kind is webhook', async () => {
    render(TriggerEditorPage, props());
    await focusSettled();

    await userEvent.click(screen.getByLabelText('Type'));
    await userEvent.click(await findFloating('option', 'Webhook'));

    expect(screen.getByRole('region', { name: 'Webhook' })).toBeInTheDocument();
    expect(screen.getByText(/X-Scylla-Signature-256/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Schedule' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /daily/i })).not.toBeInTheDocument();
  });

  it('creates a webhook trigger with its conditions, and sends nothing while one is not valid', async () => {
    render(TriggerEditorPage, props());
    await focusSettled();

    await userEvent.type(screen.getByLabelText('Name'), 'push-main');
    await chooseKind('Webhook');
    const conditions = screen.getByRole('region', { name: 'Conditions' });
    expect(conditions).toHaveTextContent('No condition: each delivery starts a run.');
    await userEvent.click(screen.getByRole('button', { name: 'Add condition' }));
    await userEvent.click(submitButton('Create'));
    await vi.waitFor(() => expect(screen.getByLabelText('Header name')).toHaveFocus());
    expect(screen.getByLabelText('Header name')).toHaveAccessibleDescription('Give a header name.');
    expect(screen.getByLabelText('Value')).toHaveAccessibleDescription('Give a value.');
    expect(create).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Header name'), 'X-GitHub-Event');
    await userEvent.type(screen.getByLabelText('Value'), 'push');
    await vi.waitFor(() => expect(submitButton('Create')).toBeEnabled());
    await userEvent.click(submitButton('Create'));

    await vi.waitFor(() => expect(create).toHaveBeenCalled());
    const [, draft] = create.mock.calls[0];
    expect(draft.source).toEqual({
      kind: 'webhook',
      conditions: [{ source: 'header', field: 'X-GitHub-Event', operator: 'is', values: ['push'] }],
    });
  });

  it('ends with the way back, then the main action, in a row that stays in view', () => {
    render(TriggerEditorPage, props());

    expect(formActions()).toEqual(['Cancel', 'Create']);
    expect(headerActions()).toEqual([]);
    const row = screen
      .getByRole('button', { name: 'Cancel' })
      .closest('[data-slot="form-actions-dock"]');
    expect(row).toHaveClass('sticky');
    // No box of the page scrolls around the row: it would hold the row in place of the window.
    expect(row?.closest('.overflow-y-auto, .overflow-auto, .overflow-hidden')).toBeNull();
  });

  it('goes back to the list on cancel, and writes nothing', async () => {
    render(TriggerEditorPage, props());

    await userEvent.type(screen.getByLabelText('Name'), 'hook');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(navigator.navigate).toHaveBeenCalledWith(LIST_PATH, undefined);
    expect(create).not.toHaveBeenCalled();
  });
});

describe('TriggerEditorPage — the hour of a schedule', () => {
  const hostZone = process.env.TZ;

  // Never at the offset of UTC: a conversion that is missing or done two times shows.
  beforeEach(() => {
    process.env.TZ = 'Europe/Paris';
  });

  afterEach(() => {
    if (hostZone === undefined) delete process.env.TZ;
    else process.env.TZ = hostZone;
  });

  it('shows the stored schedule in local time', async () => {
    render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));
    await screen.findByLabelText('Name');

    const local = convertCronToLocal('0 9 * * *');
    expect(local).not.toBe('0 9 * * *');
    expect(within(schedule()).getByText(local)).toBeInTheDocument();
  });

  it('sends the stored schedule back when only the name changed', async () => {
    render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));
    await focusSettled();

    await userEvent.type(await screen.findByLabelText('Name'), '-v2');
    await userEvent.click(submitButton('Save'));

    await vi.waitFor(() => expect(update).toHaveBeenCalled());
    const [, draft] = update.mock.calls[0];
    expect(draft.name).toBe('nightly-v2');
    expect(draft.source).toEqual({ kind: 'cron', expression: '0 9 * * *' });
  });

  it('sends a changed hour converted to UTC one time', async () => {
    render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));
    await focusSettled();
    await screen.findByLabelText('Name');

    await chooseHour('20');
    await userEvent.click(submitButton('Save'));

    await vi.waitFor(() => expect(update).toHaveBeenCalled());
    const [, draft] = update.mock.calls[0];
    expect(draft.source).toEqual({ kind: 'cron', expression: convertCronToUTC('0 20 * * *') });
  });

  it('keeps the chosen hour of a new schedule after a change of the kind and back', async () => {
    render(TriggerEditorPage, props());
    await focusSettled();
    await userEvent.type(screen.getByLabelText('Name'), 'nightly-build');

    await chooseHour('11');
    await chooseKind('Webhook');
    await chooseKind('Schedule');

    expect(within(schedule()).getByText('0 11 * * *')).toBeInTheDocument();
    await userEvent.click(submitButton('Create'));

    await vi.waitFor(() => expect(create).toHaveBeenCalled());
    const [, draft] = create.mock.calls[0];
    expect(draft.source).toEqual({ kind: 'cron', expression: convertCronToUTC('0 11 * * *') });
  });
});

describe('TriggerEditorPage — edit mode', () => {
  it('keeps the header while the trigger loads, then shapes the form: two sections of fields', () => {
    listByPipelineId.mockReturnValue(new Promise(() => {}));
    render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Edit trigger' })).toBeInTheDocument();
    const skeleton = screen.getByRole('status', { name: 'Loading…' });
    // A title, a hint and fields in each column, as the real sections.
    const sections = skeleton.querySelectorAll('[data-part="trigger-skeleton-section"]');
    expect(
      [...sections].map(s => s.querySelectorAll('[data-part="trigger-skeleton-field"]').length),
    ).toEqual([2, 3]);
  });

  it('seeds the form from the trigger of the pipeline list and locks its kind', async () => {
    render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));

    expect(await screen.findByLabelText('Name')).toHaveValue('nightly');
    expect(listByPipelineId).toHaveBeenCalledWith('pipeline-1');
    expect(screen.getByRole('heading', { level: 1, name: 'Edit trigger' })).toBeInTheDocument();
    expect(
      screen.getByText("You can't change the type. To switch, delete this trigger and create a new one."),
    ).toBeInTheDocument();
  });

  it('updates by trigger id rather than creating a second one, then goes back to the list', async () => {
    listByPipelineId.mockResolvedValue([trigger({ id: 'trigger-9' })]);
    render(TriggerEditorPage, props({ triggerId: 'trigger-9' }));
    await focusSettled();

    await userEvent.type(await screen.findByLabelText('Name'), '-v2');
    await userEvent.click(submitButton('Save'));

    await vi.waitFor(() => expect(update).toHaveBeenCalled());
    const [triggerId, draft] = update.mock.calls[0];
    expect(triggerId).toBe('trigger-9');
    expect(draft.name).toBe('nightly-v2');
    expect(create).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(navigator.navigate).toHaveBeenCalledWith(LIST_PATH, undefined));
  });

  it('does not say that the trigger does not exist when the triggers did not load, and tries again in place', async () => {
    const error = new ScyllaError('raw text', { code: 'UNAVAILABLE' });
    listByPipelineId.mockRejectedValue(error);
    render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(error.userMessage());
    expect(screen.queryByText('This trigger does not exist.')).not.toBeInTheDocument();

    let arrive: (value: TriggerEntity[]) => void = () => undefined;
    listByPipelineId.mockReturnValue(new Promise(resolve => (arrive = resolve)));
    const retry = within(alert).getByRole('button', { name: 'Try again' });
    await userEvent.click(retry);
    await vi.waitFor(() => expect(retry).toHaveAttribute('aria-disabled', 'true'));
    expect(screen.getByRole('alert')).toBe(alert);
    // The form with no trigger creates one: it never shows on an edit.
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();

    arrive([trigger()]);
    expect(await screen.findByLabelText('Name')).toHaveValue('nightly');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('says that the network is off, never a form that creates', async () => {
    onlineManager.setOnline(false);
    try {
      render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));
      await new Promise(resolve => setTimeout(resolve, 20));

      expect(listByPipelineId).not.toHaveBeenCalled();
      expect(screen.getByRole('alert')).toHaveTextContent("You're offline");
      expect(screen.queryByText('This trigger does not exist.')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it('says so for a trigger that is not in the pipeline', async () => {
    render(TriggerEditorPage, props({ triggerId: 'ghost' }));

    expect(await screen.findByText('This trigger does not exist.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
  });

  it('refuses to re-send a source arm this build cannot render', async () => {
    listByPipelineId.mockResolvedValue([trigger({ source: { kind: 'unknown' } })]);
    render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));

    await screen.findByLabelText('Name');
    expect(submitButton('Save')).toBeDisabled();
    expect(screen.getByText('Unknown')).toBeInTheDocument();
  });

  it('keeps a webhook trigger on the webhook section, with the signature hint', async () => {
    listByPipelineId.mockResolvedValue([
      trigger({
        source: {
          kind: 'webhook',
          webhookUrl: 'https://x/y',
          conditions: [],
        },
      }),
    ]);
    render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));

    expect(await screen.findByRole('region', { name: 'Webhook' })).toHaveTextContent(
      'X-Hub-Signature-256',
    );
  });

  it('seeds the conditions of a webhook trigger, and sends them in the update', async () => {
    listByPipelineId.mockResolvedValue([
      trigger({
        source: {
          kind: 'webhook',
          webhookUrl: 'https://x/y',
          conditions: [
            { source: 'jsonPointer', field: '/ref', operator: 'is', values: ['refs/heads/main'] },
          ],
        },
      }),
    ]);
    render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));

    expect(await screen.findByLabelText('JSON pointer')).toHaveValue('/ref');
    await userEvent.clear(screen.getByLabelText('Value'));
    await userEvent.type(screen.getByLabelText('Value'), 'refs/heads/dev');
    await userEvent.click(submitButton('Save'));

    await vi.waitFor(() => expect(update).toHaveBeenCalled());
    const [, draft] = update.mock.calls[0];
    expect(draft.source.conditions).toEqual([
      { source: 'jsonPointer', field: '/ref', operator: 'is', values: ['refs/heads/dev'] },
    ]);
  });
});

describe('TriggerEditorPage — Git triggers', () => {
  it('creates a push trigger with its branches, and shows the variables and the fixed rules', async () => {
    allowEverything();
    getByProject.mockResolvedValue(linkOn('github'));
    render(TriggerEditorPage, props());
    await focusSettled();

    await userEvent.type(screen.getByLabelText('Name'), 'push-main');
    await chooseKind('Push');
    await userEvent.type(screen.getByLabelText('Branches to include'), 'main{Enter}');
    await userEvent.type(screen.getByLabelText('Branches to exclude'), 'dependabot/*{Enter}');
    await userEvent.click(submitButton('Create'));

    await vi.waitFor(() => expect(create).toHaveBeenCalled());
    expect(create.mock.calls[0][1].source).toEqual({
      kind: 'push',
      branches: ['main'],
      excludeBranches: ['dependabot/*'],
      skipCi: true,
    });
    expect(screen.getByRole('region', { name: 'When' })).toHaveTextContent(
      'A push to a matching branch of acme/api starts a run.',
    );
    expect(screen.getByRole('region', { name: 'Variables' })).toHaveTextContent('SCYLLA_GIT_SHA');
    expect(screen.getByText(/^Pull requests from forks wait for approval/)).toBeInTheDocument();
  });

  describe('a text typed in a field of chips, then Create with no Enter', () => {
    const openPush = async () => {
      allowEverything();
      getByProject.mockResolvedValue(linkOn('github'));
      render(TriggerEditorPage, props());
      await focusSettled();
      await userEvent.type(screen.getByLabelText('Name'), 'push-main');
      await chooseKind('Push');
    };

    it('sends the typed branch', async () => {
      await openPush();
      await userEvent.type(screen.getByLabelText('Branches to include'), 'main');

      await userEvent.click(submitButton('Create'));

      await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
      expect(create.mock.calls[0][1].source).toMatchObject({ kind: 'push', branches: ['main'] });
    });

    it('sends nothing while the field refuses the text, and says why', async () => {
      await openPush();
      const branches = screen.getByLabelText('Branches to include');
      await userEvent.type(branches, 'main{Enter}main');

      for (let press = 0; press < 2; press++) {
        await userEvent.click(submitButton('Create'));
        await vi.waitFor(() => expect(branches).toHaveFocus());
        expect(branches).toHaveAccessibleDescription('This glob is already in the list.');
      }
      expect(create).not.toHaveBeenCalled();

      await userEvent.clear(branches);
      await userEvent.click(submitButton('Create'));
      await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
    });

    it('forgets a refused text whose field goes away', async () => {
      await openPush();
      await userEvent.type(screen.getByLabelText('Branches to include'), 'main{Enter}main{Tab}');
      await chooseKind('Tag');

      await userEvent.click(submitButton('Create'));

      await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
    });

    it('sends the typed value of a "one of" condition', async () => {
      render(TriggerEditorPage, props());
      await focusSettled();
      await userEvent.type(screen.getByLabelText('Name'), 'hook');
      await chooseKind('Webhook');
      await userEvent.click(screen.getByRole('button', { name: 'Add condition' }));
      await userEvent.type(screen.getByLabelText('Header name'), 'X-GitHub-Event');
      await userEvent.click(screen.getByRole('combobox', { name: 'Comparison' }));
      await userEvent.click(await findFloating('option', 'is one of'));
      await userEvent.type(screen.getByLabelText('Value'), 'push');

      await userEvent.click(submitButton('Create'));

      await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());
      expect(create.mock.calls[0][1].source.conditions[0].values).toEqual(['push']);
    });
  });

  it('offers the Git kinds disabled with no linked repository, and a way to link one', async () => {
    allowEverything();
    render(TriggerEditorPage, props());
    await vi.waitFor(() => expect(getByProject).toHaveBeenCalledWith('project-1'));

    await userEvent.click(screen.getByLabelText('Type'));

    expect(await findFloating('option', 'Push')).toHaveAttribute('data-disabled');
    expect(await findFloating('option', 'Schedule')).not.toHaveAttribute('data-disabled');
    await userEvent.click(await findFloating('button', 'Link a repository first'));
    expect(navigator.navigate).toHaveBeenCalledWith(
      '/acme/projects/project-1/settings/repository',
      undefined,
    );
  });

  it('offers the Git kinds disabled on a file pipeline: its file gives them', async () => {
    allowEverything();
    getByProject.mockResolvedValue(linkOn('github'));
    getWithLayout.mockResolvedValue(withOrigin('file'));
    render(TriggerEditorPage, props());
    await vi.waitFor(() => expect(getWithLayout).toHaveBeenCalledWith('pipeline-1'));

    await userEvent.click(screen.getByLabelText('Type'));

    expect(await findFloating('option', 'Tag')).toHaveAttribute('data-disabled');
    expect(
      screen.getByText(
        'The on table of the pipeline file gives its push, pull request and tag triggers.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText('Link a repository first')).not.toBeInTheDocument();
  });

  it('names the pull request a merge request on GitLab, and needs at least one event', async () => {
    allowEverything();
    getByProject.mockResolvedValue(linkOn('gitlab'));
    render(TriggerEditorPage, props());
    await vi.waitFor(() => expect(getByProject).toHaveBeenCalled());

    await userEvent.type(screen.getByLabelText('Name'), 'mr-into-main');
    await chooseKind('Merge request');
    for (const event of ['Opened', 'New commits', 'Reopened', 'Ready for review']) {
      await userEvent.click(screen.getByLabelText(event));
    }

    expect(screen.getByLabelText('Skip draft merge requests')).toBeChecked();
    expect(screen.getByText('Choose at least one event.')).toBeInTheDocument();
    await userEvent.click(submitButton('Create'));
    await vi.waitFor(() => expect(screen.getByLabelText('Opened')).toHaveFocus());
    expect(create).not.toHaveBeenCalled();
  });

  describe('a Scylla pipeline in a project of files', () => {
    const filesLink = { ...linkOn('github'), pipelineSource: 'file' };

    it('lets an admin allow the Git events after a warning, then offers the Git kinds', async () => {
      allowEverything();
      getByProject.mockResolvedValue(filesLink);
      const setGitEvents = vi.fn().mockResolvedValue({
        ...withOrigin('editor').origin,
        gitEventsAllowedAt: '2026-11-25T10:00:00Z',
      });
      restoreRegistry();
      restoreRegistry = withRegistry({
        triggers: {
          triggersRepository: { listByPipelineId, create, update } as unknown as TriggersRepository,
        },
        integrations: { repositoryLinkRepository: { getByProject } },
        pipeline: { pipelineRepository: { getWithLayout, setGitEvents } },
      });
      render(TriggerEditorPage, props());
      await vi.waitFor(() => expect(getWithLayout).toHaveBeenCalledWith('pipeline-1'));
      await vi.waitFor(() => expect(getByProject).toHaveBeenCalled());

      await userEvent.click(screen.getByLabelText('Type'));
      expect(await findFloating('option', 'Push')).toHaveAttribute('data-disabled');
      expect(
        screen.getByText(
          'In a project of files, push, pull request and tag of a Scylla pipeline need the opt-in of a workspace admin.',
        ),
      ).toBeInTheDocument();
      await userEvent.click(await findFloating('button', 'Allow Git events'));

      const dialog = await screen.findByRole('alertdialog');
      expect(
        within(dialog).getByText('Allow the Git events of this pipeline?'),
      ).toBeInTheDocument();
      expect(within(dialog).getByText(/^The pushes, pull requests and tags/)).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Allow Git events' }));

      expect(setGitEvents).toHaveBeenCalledWith('pipeline-1', true);
      await vi.waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      await userEvent.click(screen.getByLabelText('Type'));
      expect(await findFloating('option', 'Push')).not.toHaveAttribute('data-disabled');
    });

    it('tells a member why the Git kinds are off, with no way to allow them', async () => {
      permissionsStore.setState({
        permissions: {
          scopes: [
            {
              scope: PermissionScope.SYSTEM,
              scopeId: '',
              access: {
                kind: 'restricted',
                permissions: Object.values(Permission).filter(
                  (permission): permission is Permission =>
                    typeof permission === 'number' &&
                    permission !== Permission.SET_PIPELINE_GIT_EVENTS,
                ),
              },
            },
          ],
        },
      });
      getByProject.mockResolvedValue(filesLink);
      render(TriggerEditorPage, props());
      await vi.waitFor(() => expect(getWithLayout).toHaveBeenCalledWith('pipeline-1'));
      await vi.waitFor(() => expect(getByProject).toHaveBeenCalled());

      await userEvent.click(screen.getByLabelText('Type'));

      expect(await findFloating('option', 'Tag')).toHaveAttribute('data-disabled');
      expect(screen.getByText(/^In a project of files, push, pull request/)).toBeInTheDocument();
      expect(screen.queryByText('Allow Git events')).not.toBeInTheDocument();
    });

    it('offers the Git kinds once an admin allowed them', async () => {
      allowEverything();
      getByProject.mockResolvedValue(filesLink);
      getWithLayout.mockResolvedValue({
        ...withOrigin('editor'),
        origin: { ...withOrigin('editor').origin, gitEventsAllowedAt: '2026-11-25T10:00:00Z' },
      });
      render(TriggerEditorPage, props());
      await vi.waitFor(() => expect(getWithLayout).toHaveBeenCalledWith('pipeline-1'));
      await vi.waitFor(() => expect(getByProject).toHaveBeenCalled());

      await userEvent.click(screen.getByLabelText('Type'));

      expect(await findFloating('option', 'Push')).not.toHaveAttribute('data-disabled');
    });
  });

  it('sends the new rules of a Git trigger on save', async () => {
    listByPipelineId.mockResolvedValue([
      trigger({ name: 'tags', source: { kind: 'tag', patterns: ['v*'] } }),
    ]);
    render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));
    await focusSettled();

    await userEvent.type(await screen.findByLabelText('Tag patterns'), 'release-*{Enter}');
    await userEvent.click(submitButton('Save'));

    await vi.waitFor(() => expect(update).toHaveBeenCalled());
    expect(update.mock.calls[0][1].source).toEqual({ kind: 'tag', patterns: ['v*', 'release-*'] });
    expect(screen.getByText('Tag')).toBeInTheDocument();
  });

  it('shows a trigger of a pipeline file as read only, with no form', async () => {
    listByPipelineId.mockResolvedValue([
      trigger({ fromFile: true, source: { kind: 'tag', patterns: ['v*'] } }),
    ]);
    render(TriggerEditorPage, props({ triggerId: 'trigger-1' }));

    expect(
      await screen.findByText(
        'This trigger comes from the pipeline file. Change the file to change it.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
  });
});
