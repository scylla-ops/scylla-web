import { untrack } from 'svelte';
import { can, Permission } from '@platform/authz';
import { scyllaNavigate } from '@platform/context';
import { createMutation, createQuery, getQueryClient } from '@scylla/core-sdk';
import type { IconChoice } from '@scylla/ui';
import {
  appStateOf,
  type AppEntity,
  type CreatedApp,
  type JoinCode,
} from '@base/features/apps/domain/entities/app.entity.ts';
import {
  appMutations,
  appQueries,
  hasJoined,
  isJoining,
} from '@base/features/apps/presentation/apps.queries.ts';
import { runnerIconChange } from '@base/features/apps/presentation/presenters/runner-icon.presenter.ts';

export type RunnerStep = 'name' | 'install' | 'connected';

interface NewRunnerInput {
  workspaceId: string;
  /** Absent: step 1 makes a new runner. Present: the page connects this runner. */
  appId: string;
}

/** Zero: each project. `null`: not known here. */
type ProjectCount = number | null;

/**
 * The runner that step 1 made, for the page of its new URL: the route changes, so the page mounts
 * again. It keeps the join code of the creation, which a new code would stop.
 */
let created: (CreatedApp & { projectCount: ProjectCount }) | null = null;

const take = (appId: string) => {
  const entry = created?.app.id === appId ? created : null;
  created = null;
  return entry;
};

export const connectPath = (appId: string) => `/runners/${appId}/connect`;

/** The ViewModel of the page of a new runner, and of the connection of a runner that exists. */
export const createNewRunner = (input: () => NewRunnerInput) => {
  const workspaceId = () => input().workspaceId;
  const appId = untrack(() => input().appId);
  const handed = appId ? take(appId) : null;

  let name = $state('');
  let icon = $state<IconChoice>({ kind: 'default' });
  let someProjects = $state(false);
  let projectIds = $state<string[]>([]);
  /** The runner when the page opened. */
  let runner = $state<AppEntity | null>(handed?.app ?? null);
  let joinCode = $state<JoinCode | null>(handed?.joinCode ?? null);
  let keysBefore = $state<number | null>(handed ? 0 : null);
  let failed = $state(false);

  const create = createMutation(() => appMutations.create(workspaceId()));
  const renew = createMutation(() => appMutations.joinCode());
  const remove = createMutation(() => appMutations.remove('runner', runner?.name));
  const deleting = $derived(remove.isPending || remove.isSuccess);

  /** `SetAppIcon` is for the admins of the workspace: the others make a runner with no icon. */
  const canSetIcon = $derived(can(Permission.SET_APP_ICON, { workspaceId: workspaceId() }));
  const canReadAccess = $derived(
    can(Permission.LIST_WORKSPACE_MEMBERS, { workspaceId: workspaceId() }),
  );
  const access = createQuery(() =>
    appQueries.runnerAccess(workspaceId(), [appId], !handed && !!appId && canReadAccess),
  );
  const watched = createQuery(() => {
    const options = appQueries.waiting(appId, workspaceId(), keysBefore ?? 0);
    return {
      ...options,
      // A deleted runner: each read would fail.
      enabled: !!joinCode && keysBefore !== null && !deleting && !!options.enabled,
    };
  });

  /** The runner is made: the page goes to its own URL, with nothing to lose. */
  let made = $state(false);
  const dirty = $derived(
    !appId &&
      !made &&
      (name !== '' || icon.kind !== 'default' || someProjects || projectIds.length > 0),
  );

  const mayMakeCode = (app: AppEntity) =>
    app.createdBy === (localStorage.getItem('userId') ?? '') ||
    can(Permission.CREATE_JOIN_CODE, { workspaceId: workspaceId() });

  const newCode = () => {
    if (!appId) return;
    renew.mutate(appId, { onSuccess: code => (joinCode = code) });
  };

  // A reload, or "Finish setup": a new code, and the keys of now to see the next join.
  if (appId && !handed) {
    getQueryClient()
      .fetchQuery(appQueries.byId(appId, untrack(workspaceId)))
      .then(details => {
        if (!mayMakeCode(details.app)) {
          scyllaNavigate.goToWorkspaceRoute(`/runners/${appId}`, { replace: true });
          return;
        }
        runner = details.app;
        keysBefore = details.keys.length;
        newCode();
      })
      .catch(() => (failed = true));
  }

  const live = $derived(watched.data?.app ?? runner);
  const connected = $derived(hasJoined(watched.data, keysBefore ?? 0));
  const joining = $derived(isJoining(watched.data, keysBefore ?? 0));
  const step = $derived<RunnerStep>(!appId ? 'name' : connected ? 'connected' : 'install');
  /** The runner never had a machine: the page made it, or "Finish setup" opened it. */
  const firstMachine = $derived(!!runner && appStateOf(runner) === 'never');

  /** From the click: the icon is read before the call starts. */
  let sending = $state(false);
  const adding = $derived(sending || create.isPending);

  const projectCount = $derived.by((): ProjectCount => {
    if (handed) return handed.projectCount;
    const value = access.data?.get(appId);
    if (value?.kind === 'all') return 0;
    return value?.kind === 'some' ? value.projects.length : null;
  });

  return {
    get step() {
      return step;
    },
    /** Step 1 holds a value that no runner has yet. */
    get dirty() {
      return dirty;
    },
    get runner() {
      return live;
    },
    get firstMachine() {
      return firstMachine;
    },
    /** No machine joined a runner that never had one: to leave now leaves it unused. */
    get waitsForMachine() {
      return step === 'install' && firstMachine && !joining;
    },
    get joining() {
      return joining;
    },
    get deleting() {
      return deleting;
    },
    /** Deletes the runner of the page. */
    remove: () => remove.mutateAsync(appId),
    get joinCode() {
      return joinCode;
    },
    get renewing() {
      return renew.isPending;
    },
    get failed() {
      return failed;
    },
    get accessGranted() {
      return handed?.accessGranted ?? true;
    },
    get projectCount() {
      return projectCount;
    },
    get name() {
      return name;
    },
    set name(value: string) {
      name = value;
    },
    get icon() {
      return icon;
    },
    set icon(value: IconChoice) {
      icon = value;
    },
    get canSetIcon() {
      return canSetIcon;
    },
    get someProjects() {
      return someProjects;
    },
    set someProjects(value: boolean) {
      someProjects = value;
    },
    get projectIds() {
      return projectIds;
    },
    set projectIds(value: string[]) {
      projectIds = value;
    },
    get adding() {
      return adding;
    },
    newCode,
    async add() {
      if (adding) return;
      sending = true;
      const chosen = someProjects ? projectIds : [];
      try {
        const change = canSetIcon ? await runnerIconChange(icon, undefined) : undefined;
        create.mutate(
          { name, runner: true, projectIds: chosen, icon: change },
          {
            onSuccess: result => {
              made = true;
              created = { ...result, projectCount: chosen.length };
              scyllaNavigate.goToWorkspaceRoute(connectPath(result.app.id), { replace: true });
            },
          },
        );
      } finally {
        sending = false;
      }
    },
  };
};
