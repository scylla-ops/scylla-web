/** The apps of a workspace; a runner is an app that runs jobs. Each read checks itself. */
export type {
  AppEntity,
  AppHost,
  AppJob,
  AppKeyEntity,
  AppState,
  CreatedApp,
  JoinCode,
} from './domain/entities/app.entity.ts';
export { appStateOf } from './domain/entities/app.entity.ts';
export { dailyCountsOf, type RunnerStats } from './domain/structs/runner-stats.struct.ts';
/** How a runner shows in `IdentityAvatar`: the icon that an admin chose, or the default bot. */
export { runnerProfile } from './presentation/presenters/runner-icon.presenter.ts';
export {
  appQueries,
  appMutations,
  APPS_QUERY_ROOT,
  APPS_QUERY_KEY,
  APP_QUERY_KEY,
  CREATE_APP_MUTATION_KEY,
  type AppFilter,
} from './presentation/apps.queries.ts';
/** A loader: a barrel must not re-export a component. */
export const loadNoRunnersBanner = () =>
  import('./presentation/ui/components/NoRunnersBanner/NoRunnersBanner.svelte');
