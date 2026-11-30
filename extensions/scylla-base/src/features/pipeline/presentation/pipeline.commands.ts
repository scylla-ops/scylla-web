import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import ListChecksIcon from '@lucide/svelte/icons/list-checks';
import PencilIcon from '@lucide/svelte/icons/pencil';
import WorkflowIcon from '@lucide/svelte/icons/workflow';
import { Permission } from '@platform/authz';
import { contextStore } from '@platform/context';
import { routeParams, type CommandDefinition } from '@scylla/core-sdk';
import { toRune } from '@scylla/ui/stores';
import type { PipelineStarterId } from '../domain/structs/pipeline-starter.struct.ts';
import { STARTER_VIEWS } from './presenters/pipeline-starter.presenter.ts';

const context = toRune(contextStore);

/** The URL below the open project. `null` when the current URL has no project. */
const inProject = (path: string): string | null => {
  const { workspaceSlug, projectId } = routeParams();
  return workspaceSlug && projectId ? `/${workspaceSlug}/projects/${projectId}/${path}` : null;
};

const openPipeline = () => routeParams().pipelineId;

const pipelineName = () => context().pipeline.name ?? openPipeline();

const STARTER_KEYWORDS = msg`starter template example ci`;

/**
 * The full name of each row: two rows of the bar never read the same. "Docker" is a keyword, not a
 * word of the name: the bar finds a name with two typing errors, thus "doctor" would find it.
 */
const STARTER_COMMAND_TEXTS: Record<
  PipelineStarterId,
  { title: MessageDescriptor; keywords: MessageDescriptor }
> = {
  tests: { title: msg`New pipeline: run the tests at each push`, keywords: STARTER_KEYWORDS },
  'docker-image': {
    title: msg`New pipeline: build and push a container image`,
    keywords: msg`docker registry starter template example ci`,
  },
  deploy: { title: msg`New pipeline: deploy an app`, keywords: STARTER_KEYWORDS },
};

/** A new pipeline from each starter, as the menu of the editor offers them. */
const starterCommands = STARTER_VIEWS.map(({ id, icon }): CommandDefinition => ({
  id: `pipeline.create.${id}`,
  kind: 'create',
  ...STARTER_COMMAND_TEXTS[id],
  icon,
  permission: Permission.CREATE_PIPELINE,
  available: () => !!routeParams().projectId,
  here: () => !!routeParams().projectId && !openPipeline(),
  place: () => context().project.name ?? undefined,
  form: { path: () => inProject(`create?starter=${id}`) },
}));

export const pipelineCommands: readonly CommandDefinition[] = [
  {
    id: 'pipeline.create',
    kind: 'create',
    title: msg`New pipeline`,
    keywords: msg`create add workflow`,
    icon: WorkflowIcon,
    permission: Permission.CREATE_PIPELINE,
    available: () => !!routeParams().projectId,
    here: () => !!routeParams().projectId && !openPipeline(),
    place: () => context().project.name ?? undefined,
    form: { path: () => inProject('create') },
  },
  ...starterCommands,
  {
    id: 'pipeline.jobs',
    kind: 'go',
    title: msg`Jobs of this pipeline`,
    keywords: msg`runs history logs`,
    icon: ListChecksIcon,
    permission: Permission.LIST_JOBS_BY_PIPELINE,
    here: () => !!openPipeline(),
    place: pipelineName,
    path: () => (openPipeline() ? inProject(`pipelines/${openPipeline()}/jobs`) : null),
  },
  {
    id: 'pipeline.edit',
    kind: 'go',
    title: msg`Edit this pipeline`,
    keywords: msg`editor change nodes`,
    icon: PencilIcon,
    permission: Permission.UPDATE_PIPELINE,
    here: () => !!openPipeline(),
    place: pipelineName,
    path: () => (openPipeline() ? inProject(`edit/${openPipeline()}`) : null),
  },
];
