import {
  currentPathname,
  holdsLeave,
  navigateBack,
  navigateTo,
  type NavigateOptions,
} from '@scylla/core-sdk';
import { contextStore } from './context.store.ts';
import { slugifyWorkspaceName } from '@shared/utils/slug.ts';

/** Builds the URL from the current workspace and project, read at call time. */

/** The slug of the active workspace. A context saved before the slugs has its name only. */
export const activeWorkspaceSlug = (): string | null => {
  const { slug, name } = contextStore.getState().workspace;
  return slug || (name ? slugifyWorkspaceName(name) : null);
};

const getWorkspacePrefix = () => {
  const slug = activeWorkspaceSlug();
  return slug ? `/${slug}` : '';
};

const goToSubRoute = (subPath: string, options = {}) => {
  const pathname = currentPathname();
  const base = pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  const cleanSubPath = subPath.startsWith('/') ? subPath.slice(1) : subPath;
  navigateTo(`${base}/${cleanSubPath}`, options);
};

const goToProject = (id: string, name: string) => {
  navigateTo(`${getWorkspacePrefix()}/projects/${id}`);
  contextStore.getState().setProject(id, name);
};

/** `starter`: the new pipeline opens with the nodes of a starter (`?starter=tests`). */
const goToCreatePipeline = (starter?: string) => {
  const query = starter ? `?starter=${encodeURIComponent(starter)}` : '';
  navigateTo(
    `${getWorkspacePrefix()}/projects/${contextStore.getState().project.id}/create${query}`,
  );
};

/** `exportFile`: the editor opens with the export of the pipeline as a file (`?export=file`). */
const goToEditPipeline = (id: string, name: string, options: { exportFile?: boolean } = {}) => {
  const query = options.exportFile ? '?export=file' : '';
  navigateTo(
    `${getWorkspacePrefix()}/projects/${contextStore.getState().project.id}/edit/${id}${query}`,
  );
  contextStore.getState().setPipeline(id, name);
};

/** The read-only page of a pipeline that comes from a file of the repository. */
const goToFilePipeline = (id: string, name: string) => {
  const projectId = contextStore.getState().project.id;
  navigateTo(`${getWorkspacePrefix()}/projects/${projectId}/pipelines/${id}`);
  contextStore.getState().setPipeline(id, name);
};

// No `name`: the caller is already inside this pipeline.
const goToJobs = (id: string, name?: string) => {
  const projectId = contextStore.getState().project.id;
  navigateTo(`${getWorkspacePrefix()}/projects/${projectId}/pipelines/${id}/jobs`);
  if (name) contextStore.getState().setPipeline(id, name);
};

/** `projectId`: the project of the job, when it is not the project of the context. */
const goToJobDetails = (
  pipelineId: string,
  jobId: string,
  options: { nodeId?: string; pipelineName?: string; projectId?: string } = {},
) => {
  const projectId = options.projectId ?? contextStore.getState().project.id;
  const query = options.nodeId ? `?node=${encodeURIComponent(options.nodeId)}` : '';
  navigateTo(
    `${getWorkspacePrefix()}/projects/${projectId}/pipelines/${pipelineId}/jobs/${jobId}${query}`,
  );
  if (options.pipelineName) contextStore.getState().setPipeline(pipelineId, options.pipelineName);
};

/** `newKind`: the form of a new trigger, on that kind (`/new?kind=push`). */
const goToTriggers = (id: string, name: string, options: { newKind?: string } = {}) => {
  const projectId = contextStore.getState().project.id;
  const page = options.newKind ? `/new?kind=${encodeURIComponent(options.newKind)}` : '';
  navigateTo(`${getWorkspacePrefix()}/projects/${projectId}/pipelines/${id}/triggers${page}`);
  contextStore.getState().setPipeline(id, name);
};

/** A user of the server, in its administration: outside any workspace. */
const goToUser = (userId: string) => {
  navigateTo(`/admin/users/${userId}`);
};

/** The account of the session. */
const goToAccount = () => {
  navigateTo(`${getWorkspacePrefix()}/account`);
};

/** The URL of a page of any workspace, the active one or not, from its slug. With no path, its dashboard. */
export const workspaceUrl = (slug: string, path = 'dashboard'): string => `/${slug}/${path}`;

/**
 * Makes a workspace the active one and opens a page of it. The page on the screen is asked first: a
 * change of the active workspace closes it, with its draft. When the person stays, nothing changes.
 * The page that is open already stays as it is, with its draft.
 */
export const openWorkspace = (
  workspace: { id: string; name: string; slug: string },
  path?: string,
  options?: NavigateOptions,
): void => {
  const url = workspaceUrl(workspace.slug, path);
  if (url === currentPathname()) return;
  const go = () => {
    contextStore.getState().setWorkspace(workspace.id, workspace.name, workspace.slug);
    navigateTo(url, options);
  };
  // The cases of the router: a redirect is not a choice of the person.
  if (options?.replace || !holdsLeave(go)) go();
};

const goToRunnerDetails = (runnerId: string) => {
  navigateTo(`${getWorkspacePrefix()}/runners/${runnerId}`);
};

const goToWorkspaceRoute = (path: string, options?: NavigateOptions) => {
  navigateTo(`${getWorkspacePrefix()}${path.startsWith('/') ? path : `/${path}`}`, options);
};

const projectPrefix = (projectId: string) => `${getWorkspacePrefix()}/projects/${projectId}`;

/**
 * The URLs of the pages of the active workspace, for an `<a href>`: a middle click opens them in
 * a new tab. The caller names the project: a link can go out of the active project.
 */
export const scyllaHref = {
  projects: (): string => `${getWorkspacePrefix()}/projects`,
  project: (projectId: string): string => projectPrefix(projectId),
  jobs: (projectId: string, pipelineId: string): string =>
    `${projectPrefix(projectId)}/pipelines/${pipelineId}/jobs`,
  /** With a node, the page opens on the logs of that node. */
  job: (projectId: string, pipelineId: string, jobId: string, nodeId?: string): string =>
    `${projectPrefix(projectId)}/pipelines/${pipelineId}/jobs/${jobId}${
      nodeId ? `?nodes=${encodeURIComponent(nodeId)}` : ''
    }`,
  triggers: (projectId: string, pipelineId: string): string =>
    `${projectPrefix(projectId)}/pipelines/${pipelineId}/triggers`,
  runners: (): string => `${getWorkspacePrefix()}/runners`,
  runner: (runnerId: string): string => `${getWorkspacePrefix()}/runners/${runnerId}`,
} as const;

export const scyllaNavigate = {
  navigate: navigateTo,
  goToEditPipeline,
  goToFilePipeline,
  goToUser,
  goToAccount,
  goToSubRoute,
  goToCreatePipeline,
  goToJobs,
  goToJobDetails,
  goToTriggers,
  goToRunnerDetails,
  goBack: navigateBack,
  goToProject,
  goToWorkspaceRoute,
} as const;

export type ScyllaNavigate = typeof scyllaNavigate;
