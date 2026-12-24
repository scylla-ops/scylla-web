import { contextStore } from '@platform/context';
import { createMutation, createQuery } from '@scylla/core-sdk';
import { t } from '@scylla/ui/i18n';
import { toRune } from '@scylla/ui/stores';
import { titledLoadFailureOf } from '@shared/presentation/presenters/load-failure.presenter.ts';
import {
  dashboardOf,
  firstDashboardSet,
  TEMPLATES,
  type DashboardLayout,
  type DashboardSet,
  type DashboardVisibility,
  type LayoutWidget,
  type TemplateId,
} from '@base/features/dashboard/domain/structs/dashboard-layout.struct.ts';
import { dashboardMessages } from '@base/features/dashboard/presentation/messages/dashboard.messages.ts';
import { editorMessages } from '@base/features/dashboard/presentation/messages/editor.messages.ts';
import {
  dashboardLayoutMutations,
  dashboardLayoutQueries,
  setMyDefault,
} from '@base/features/dashboard/presentation/dashboard-layout.queries.ts';

const newId = (): string => crypto.randomUUID().slice(0, 8);

/** What there is to show when the dashboards did not load: no dashboard is the one of the user. */
const NO_DASHBOARD: DashboardSet = { defaultId: '', dashboards: [] };

/** The widgets of a template or of a dashboard, with new ids. */
const copied = (widgets: readonly LayoutWidget[]): LayoutWidget[] =>
  widgets.map(widget => ({ ...widget, id: newId() }));

/** How a new dashboard starts: a template, or a copy of a dashboard. */
export type DashboardStart = { template: TemplateId } | { copyOf: string };

/**
 * The dashboards of the workspace and their changes, on the server. Each change sends the version
 * that the page read: a conflict reads the dashboards again. The page and the panel each create
 * one: the query cache holds one set.
 */
export const createDashboards = () => {
  const context = toRune(contextStore);
  const workspaceId = $derived(context().workspace.id);
  const query = createQuery(() => dashboardLayoutQueries.set(workspaceId, t(dashboardMessages.opsOverview)));
  const createOne = createMutation(() => dashboardLayoutMutations.create(workspaceId));
  const updateOne = createMutation(() => dashboardLayoutMutations.update(workspaceId));
  const removeOne = createMutation(() => dashboardLayoutMutations.remove(workspaceId));
  const teamDefault = createMutation(() => dashboardLayoutMutations.teamDefault(workspaceId));

  const failure = $derived(titledLoadFailureOf(query, dashboardMessages.loadError));
  const set = $derived<DashboardSet>(
    query.data ?? (failure ? NO_DASHBOARD : firstDashboardSet(t(dashboardMessages.opsOverview))),
  );

  /**
   * A layout that the server does not have yet is created; else it changes at its version. Gives
   * `false` when the server refuses: the mutation shows the toast.
   */
  const change = async (
    id: string,
    next: { name?: string; widgets?: readonly LayoutWidget[]; visibility?: DashboardVisibility },
  ): Promise<boolean> => {
    const dashboard = dashboardOf(set, id);
    if (!dashboard) return true;
    try {
      if (dashboard.version === undefined) {
        await createOne.mutateAsync({
          name: next.name ?? dashboard.name,
          widgets: next.widgets ?? dashboard.widgets,
          visibility: next.visibility ?? 'private',
        });
      } else {
        await updateOne.mutateAsync({ id, version: dashboard.version, ...next });
      }
      return true;
    } catch {
      return false;
    }
  };

  return {
    get set() {
      return set;
    },
    /** The first load failed, or it waits for the network. `set` is then empty. */
    get failure() {
      return failure;
    },
    get loaded() {
      return query.isSuccess;
    },
    /**
     * True while `set` is the data of the query, not the placeholder of the first load. It stays
     * true when a later refetch fails (`loaded` is then false). No edit before: a save of the
     * placeholder does not reach the dashboard of the user.
     */
    get known() {
      return query.data !== undefined;
    },
    /** `null`: the default dashboard. `undefined` when no dashboard has the id. */
    dashboardOf: (id: string | null): DashboardLayout | undefined => dashboardOf(set, id),
    isDefault: (id: string) => set.defaultId === id,
    /** A change of a dashboard is on its way to the server. */
    get saving() {
      return createOne.isPending || updateOne.isPending;
    },
    saveWidgets: (id: string, widgets: readonly LayoutWidget[]) => void change(id, { widgets }),
    /** Resolves with `true` when the name is saved, or when there is nothing to change. */
    rename: async (id: string, name: string): Promise<boolean> =>
      name.trim() ? change(id, { name: name.trim() }) : true,
    share: (id: string, visibility: DashboardVisibility) => void change(id, { visibility }),
    setDefault: (id: string) => setMyDefault(workspaceId, id),
    setTeamDefault: (id: string) => teamDefault.mutate(id),
    remove: (id: string) => {
      if (dashboardOf(set, id)?.version !== undefined) removeOne.mutate(id);
    },
    /** Resolves with the new dashboard, once the server has it. */
    create: async (name: string, start: DashboardStart, makeDefault: boolean): Promise<DashboardLayout> => {
      const source =
        'template' in start ? TEMPLATES[start.template] : (dashboardOf(set, start.copyOf)?.widgets ?? []);
      const created = await createOne.mutateAsync({ name: name.trim(), widgets: copied(source), visibility: 'private' });
      if (makeDefault) setMyDefault(workspaceId, created.id);
      return created;
    },
    duplicate: async (id: string): Promise<string | null> => {
      const dashboard = dashboardOf(set, id);
      if (!dashboard) return null;
      const created = await createOne.mutateAsync({
        name: t(editorMessages.copyName(dashboard.name)),
        widgets: copied(dashboard.widgets),
        visibility: 'private',
      });
      return created.id;
    },
  };
};

export type DashboardsState = ReturnType<typeof createDashboards>;
