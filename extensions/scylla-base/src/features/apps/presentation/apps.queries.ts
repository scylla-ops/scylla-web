import { getModuleDomain, getQueryClient, mutationOptions, queryOptions } from '@scylla/core-sdk';
import { i18n } from '@lingui/core';
import { Permission, authorizationReady, can } from '@platform/authz';
import { copyToClipboard, toast } from '@scylla/ui/utils';
import { uninstallCommands } from './runner-uninstall.ts';
import type { CustomIconChange } from '@shared/domain/structs/custom-icon.struct.ts';
import { ScyllaError } from '@shared/utils/scylla-error.ts';
import type { AppsModule } from '../apps.module.ts';
import type {
  AppDetails,
  AppJobPage,
  AppJobsQuery,
  CreatedApp,
} from '../domain/entities/app.entity.ts';
import { appsMessages } from './messages/apps.messages.ts';
import { appRolesOf } from '@base/features/apps/domain/structs/app-list.struct.ts';
import { runnerAccessOf, type RunnerChange } from '../domain/structs/runner-access.struct.ts';
import type { RunnerStats } from '../domain/structs/runner-stats.struct.ts';
import type { StatsPeriod } from '../domain/structs/stats-period.struct.ts';
import { accessQueries, projectRef, workspaceRef, type ObjectRef } from '@base/features/access';
import { keepRecentColor, projectQueries } from '@base/features/project';

const repository = () => getModuleDomain<typeof AppsModule.domain>('apps').appsRepository;

/** A new app. A runner of some projects gets `runner` on each of them only. */
export interface NewApp {
  name: string;
  runner: boolean;
  projectIds?: readonly string[];
  /** Set with `SetAppIcon` just after the creation. */
  icon?: CustomIconChange;
}

/**
 * `CreateApp` has no icon: it goes in a `SetAppIcon` just after, in the same action. The app
 * stays when only the icon fails, and a toast tells it.
 */
export const withIcon = async (
  created: CreatedApp,
  icon: CustomIconChange | undefined,
): Promise<CreatedApp> => {
  if (!icon) return created;
  try {
    const app = await repository().setIcon(created.app.id, icon);
    if (icon.kind === 'glyph') keepRecentColor(icon.color);
    return { ...created, app };
  } catch (error) {
    const reason = ScyllaError.from(error).userMessage();
    const message = created.app.runner ? appsMessages.runnerIconNotSaved : appsMessages.iconNotSaved;
    toast.error(i18n._(message(reason)));
    return created;
  }
};

/** Which apps a list shows. */
export type AppFilter = 'all' | 'runners' | 'others';

const runnerOf = (filter: AppFilter): boolean | undefined =>
  filter === 'all' ? undefined : filter === 'runners';

/** A machine joined with a new key, and, for a runner, it is connected. */
export const hasJoined = (details: AppDetails | undefined, keysBefore: number): boolean =>
  !!details && details.keys.length > keysBefore && (!details.app.runner || details.app.connected);

/** A machine joined with a new key, and its runner did not connect yet. */
export const isJoining = (details: AppDetails | undefined, keysBefore: number): boolean =>
  !!details && details.keys.length > keysBefore && !details.app.connected;

export const APPS_QUERY_ROOT = ['apps'] as const;
/** The onboarding tour follows the creation of the first runner. */
export const CREATE_APP_MUTATION_KEY = ['apps', 'create'] as const;
export const APPS_QUERY_KEY = (workspaceId: string, filter: AppFilter) =>
  [...APPS_QUERY_ROOT, workspaceId, filter] as const;
export const APP_QUERY_KEY = (appId: string) => [...APPS_QUERY_ROOT, 'one', appId] as const;
export const APP_JOBS_QUERY_KEY = (appId: string) => [...APPS_QUERY_ROOT, 'jobs', appId] as const;

/** The recent jobs of a runner: enough for its stats and its list. */
const RECENT_JOBS = 100;

/**
 * Each read checks `list_apps` or `get_app` itself: other features run them. The runners and the
 * other apps need the same right on the server; the UI names it twice.
 */
const canList = (workspaceId: string) =>
  authorizationReady() &&
  (can(Permission.LIST_RUNNERS, { workspaceId: workspaceId }) ||
    can(Permission.LIST_APPS_BY_WORKSPACE, { workspaceId: workspaceId }));

/** The stats of the runners need their own right: a reader of the apps can miss it. */
const canReadStats = (workspaceId: string) =>
  authorizationReady() && can(Permission.READ_APP_STATS, { workspaceId: workspaceId });

/**
 * The roles on the workspace, and on each of its projects. Each read has its own new tries: a query
 * that runs it has none (`retry: false`), or each of its tries would start them all again.
 */
const rolesInWorkspace = async (workspaceId: string) => {
  const client = getQueryClient();
  const roles = (object: ObjectRef) =>
    client.fetchQuery({ ...accessQueries.list(object), staleTime: 0 });
  const [workspace, projects] = await Promise.all([
    roles(workspaceRef(workspaceId)),
    client.fetchQuery(projectQueries.lookup(workspaceId)),
  ]);
  const byProject = await Promise.all(
    projects.items.map(async project => ({
      id: project.id,
      name: project.name,
      entries: await roles(projectRef(project.id)),
    })),
  );
  return { workspace, byProject };
};

export const appQueries = {
  /** Anyone can read it, and only a new server changes it. */
  server: () =>
    queryOptions({
      queryKey: [...APPS_QUERY_ROOT, 'server'] as const,
      queryFn: () => repository().getServerInfo(),
      staleTime: 60 * 60 * 1000,
    }),

  list: (workspaceId: string, filter: AppFilter = 'all') =>
    queryOptions({
      queryKey: APPS_QUERY_KEY(workspaceId, filter),
      queryFn: () => repository().listApps(workspaceId, runnerOf(filter)),
      enabled: !!workspaceId && canList(workspaceId),
      // The connection of a runner changes on its own.
      refetchInterval: 15_000,
    }),

  /** The runners of a workspace: the pipelines warn when none is connected. */
  runners: (workspaceId: string) => appQueries.list(workspaceId, 'runners'),

  byId: (appId: string, workspaceId: string) =>
    queryOptions({
      queryKey: APP_QUERY_KEY(appId),
      queryFn: () => repository().getApp(appId),
      enabled:
        !!appId && authorizationReady() && can(Permission.READ_APP, { workspaceId: workspaceId }),
      refetchInterval: 15_000,
    }),

  /**
   * An app that a join waits for: it reads it every 2 s until a machine joined with a new key
   * (more than `keysBefore`) and the runner connected.
   */
  waiting: (appId: string, workspaceId: string, keysBefore: number) =>
    queryOptions({
      ...appQueries.byId(appId, workspaceId),
      refetchInterval: query => (hasJoined(query.state.data, keysBefore) ? false : 2_000),
    }),

  jobs: (workspaceId: string, appId: string, enabled = true) =>
    queryOptions({
      queryKey: APP_JOBS_QUERY_KEY(appId),
      queryFn: () => repository().listJobs(workspaceId, appId, RECENT_JOBS),
      enabled: enabled && !!workspaceId && !!appId,
    }),

  /**
   * The newest jobs of a runner that match a query. A longer list asks again for all its jobs, and
   * keeps the shorter list on the screen until they come.
   */
  jobPage: (workspaceId: string, appId: string, query: AppJobsQuery, enabled = true) =>
    queryOptions({
      queryKey: [
        ...APPS_QUERY_ROOT,
        'jobs',
        'page',
        query.limit,
        [...(query.statuses ?? [])],
        query.text?.trim() ?? '',
        appId,
      ] as const,
      queryFn: () => repository().listJobPage(workspaceId, appId, query),
      enabled: enabled && !!workspaceId && !!appId,
      placeholderData: (previous: AppJobPage | undefined) => previous,
      // A running job ends on its own.
      refetchInterval: 15_000,
    }),

  /** The 30 days of each runner with a job in them, by runner. */
  runnerStats: (workspaceId: string) =>
    queryOptions({
      queryKey: [...APPS_QUERY_ROOT, 'stats', workspaceId] as const,
      queryFn: async () =>
        new Map(
          (await repository().listRunnerStats(workspaceId)).map(stats => [stats.runnerId, stats]),
        ),
      enabled: !!workspaceId && canReadStats(workspaceId),
      refetchInterval: 60_000,
    }),

  /** The projects of each runner, from the `runner` roles on the workspace and on each project. */
  runnerAccess: (workspaceId: string, runnerIds: readonly string[], enabled: boolean) =>
    queryOptions({
      queryKey: [...APPS_QUERY_ROOT, 'access', workspaceId, [...runnerIds].sort()] as const,
      queryFn: async () => {
        const { workspace, byProject } = await rolesInWorkspace(workspaceId);
        return new Map(runnerIds.map(id => [id, runnerAccessOf(id, workspace, byProject)]));
      },
      retry: false,
      enabled: enabled && !!workspaceId && runnerIds.length > 0,
    }),

  /** The roles of each app, on the workspace and on each project. */
  appRoles: (
    workspaceId: string,
    workspaceName: string,
    appIds: readonly string[],
    enabled: boolean,
  ) =>
    queryOptions({
      queryKey: [...APPS_QUERY_ROOT, 'roles', workspaceId, [...appIds].sort()] as const,
      queryFn: async () => {
        const { workspace, byProject } = await rolesInWorkspace(workspaceId);
        const named = { name: workspaceName, entries: workspace };
        return new Map(appIds.map(id => [id, appRolesOf(id, named, byProject)]));
      },
      retry: false,
      enabled: enabled && !!workspaceId && appIds.length > 0,
    }),

  /**
   * The days of a period of one runner. A new period keeps the stats of the last one on the screen
   * until its own stats come.
   */
  runnerStatsOf: (appId: string, workspaceId: string, period: StatsPeriod | null) =>
    queryOptions({
      queryKey: [...APPS_QUERY_ROOT, 'stats', 'one', period?.from, period?.to, appId] as const,
      queryFn: () => repository().getRunnerStats(appId, period ?? undefined),
      enabled: !!appId && !!period && canReadStats(workspaceId),
      placeholderData: (previous: RunnerStats | undefined) =>
        previous?.runnerId === appId ? previous : undefined,
      refetchInterval: 60_000,
    }),
};

/** Must match the key of `slotUsageQueries` of `dashboard`: not imported, to keep the graph acyclic. */
const SLOT_USAGE_ROOT = ['dashboard', 'slot-usage'] as const;

const invalidateApps = () => getQueryClient().invalidateQueries({ queryKey: APPS_QUERY_ROOT });

/**
 * The key of a query on one app ends with its id. A page stays open during the invalidation, and
 * the server refuses each read on a deleted app.
 */
const removeQueriesOfApp = (appId: string) =>
  getQueryClient().removeQueries({
    queryKey: APPS_QUERY_ROOT,
    predicate: query => query.queryKey.at(-1) === appId,
  });

export const appMutations = {
  /** Gives the first join code: the page shows it once. */
  create: (workspaceId: string) =>
    mutationOptions({
      mutationKey: CREATE_APP_MUTATION_KEY,
      mutationFn: async ({ name, runner, projectIds = [], icon }: NewApp) =>
        withIcon(
          await repository().createApp(workspaceId, name.trim(), runner, projectIds),
          icon,
        ),
      onSuccess: () => invalidateApps(),
    }),

  /**
   * With a `name`, the toast names the app. With the system `os` of a runner, the toast has a
   * button that copies the command that removes the runner from its machine.
   */
  remove: (kind: 'app' | 'runner' = 'app', name?: string, os?: string) =>
    mutationOptions({
      mutationFn: (appId: string) => repository().deleteApp(appId),
      onSuccess: (_result, appId) => {
        const deleted = kind === 'runner' ? appsMessages.runnerDeleted : appsMessages.deleted;
        const message = i18n._(name ? appsMessages.namedDeleted(name) : deleted);
        const command = uninstallCommands(os).script;
        if (kind === 'runner' && command) {
          toast.success(message, {
            action: {
              label: i18n._(appsMessages.copyUninstall),
              onClick: () => void copyToClipboard(command),
            },
          });
        } else toast.success(message);
        removeQueriesOfApp(appId);
        return invalidateApps();
      },
    }),

  joinCode: () =>
    mutationOptions({
      mutationFn: (appId: string) => repository().createJoinCode(appId),
    }),

  renameKey: () =>
    mutationOptions({
      mutationFn: ({ appId, keyId, label }: { appId: string; keyId: string; label: string }) =>
        repository().renameKey(appId, keyId, label.trim()),
      onSuccess: (_key, { appId }) => {
        toast.success(i18n._(appsMessages.keyRenamed));
        return getQueryClient().invalidateQueries({ queryKey: APP_QUERY_KEY(appId) });
      },
    }),

  /** Gives and takes back the role `runner` of a runner, the grants first. */
  changeAccess: (workspaceId: string) =>
    mutationOptions({
      mutationFn: ({ appId, changes }: { appId: string; changes: readonly RunnerChange[] }) =>
        repository().changeRunner(workspaceId, appId, changes),
      onSuccess: () => {
        toast.success(i18n._(appsMessages.accessChanged));
        const client = getQueryClient();
        return Promise.all([
          client.invalidateQueries({ queryKey: ['access'] }),
          client.invalidateQueries({ queryKey: [...APPS_QUERY_ROOT, 'access'] }),
        ]);
      },
    }),

  /** A disabled app gets no token and no job; its running jobs stop. */
  disable: () =>
    mutationOptions({
      mutationFn: (appId: string) => repository().disableApp(appId),
      onSuccess: app => {
        toast.success(i18n._(appsMessages.disabledToast(app.name)));
        return invalidateApps();
      },
    }),

  enable: () =>
    mutationOptions({
      mutationFn: (appId: string) => repository().enableApp(appId),
      onSuccess: app => {
        toast.success(i18n._(appsMessages.enabledToast(app.name)));
        return invalidateApps();
      },
    }),

  /** Replaces the labels that an admin gives to a runner. */
  setLabels: () =>
    mutationOptions({
      mutationFn: ({ appId, labels }: { appId: string; labels: readonly string[] }) =>
        repository().setLabels(appId, labels),
      onSuccess: () => {
        toast.success(i18n._(appsMessages.labelsChanged));
        return invalidateApps();
      },
    }),

  /** Changes the jobs at once of a runner. */
  setCapacity: () =>
    mutationOptions({
      mutationFn: ({ appId, capacity }: { appId: string; capacity: number }) =>
        repository().setCapacity(appId, capacity),
      onSuccess: (_app, { capacity }) => {
        toast.success(i18n._(appsMessages.capacityChanged(capacity)));
        return Promise.all([
          invalidateApps(),
          getQueryClient().invalidateQueries({ queryKey: SLOT_USAGE_ROOT }),
        ]);
      },
    }),

  setIcon: () =>
    mutationOptions({
      mutationFn: ({ appId, icon }: { appId: string; icon: CustomIconChange }) =>
        repository().setIcon(appId, icon),
      onSuccess: () => {
        toast.success(i18n._(appsMessages.iconChanged));
        return invalidateApps();
      },
    }),

  revokeKey: () =>
    mutationOptions({
      mutationFn: ({ appId, keyId }: { appId: string; keyId: string }) =>
        repository().revokeKey(appId, keyId),
      onSuccess: (_result, { appId }) => {
        toast.success(i18n._(appsMessages.keyRevoked));
        return getQueryClient().invalidateQueries({ queryKey: APP_QUERY_KEY(appId) });
      },
    }),
};
