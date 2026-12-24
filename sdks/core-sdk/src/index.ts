export type { Register, RoutePermission } from './extension/register.struct.ts';
export {
  Extension,
  extensionOf,
  type ExtensionClass,
  type ExtensionManifest,
} from './extension/extension.decorator.ts';
export {
  installedExtensions,
  setInstalledExtensions,
} from './extension/installed-extensions.ts';
export type {
  AccessPolicy,
  NavSectionDefinition,
  QueryErrorHandler,
  QueryErrorOptions,
  QueryRetryPolicy,
  SecondSidebarLink,
  SecondSidebarSearch,
  SecondSidebarSection,
  SecondSidebarSectionAction,
  SecondSidebarStatus,
  ShellContributions,
} from './extension/contributions.struct.ts';

export type {
  ScyllaModule,
  ModuleRoute,
  ModuleRoutes,
  NavLink,
  NavLinkAction,
  NavGroup,
  PageComponent,
  PageLoader,
  RouteMount,
  RouteParams,
  RouteShare,
  RouteSource,
} from './routing/scylla-module.struct.ts';
export { commandForm } from './extension/command.struct.ts';
export type {
  ActionCommand,
  ChoiceCommand,
  CommandDefinition,
  CommandForm,
  CommandFormProps,
  ConfirmCommand,
  CreateCommand,
  GoCommand,
  ToggleCommand,
} from './extension/command.struct.ts';
export { navLinks, setNavLinks, type AppNavLink } from './navigation/nav-links.ts';
export type { BreadcrumbFn, BreadcrumbParams, Crumb, TrailCrumb } from './routing/crumb.struct.ts';
export type { LayoutComponent, MountDefinition, RouteWrapper } from './routing/mount.struct.ts';
export { default as Redirect } from './routing/Redirect.svelte';

export {
  currentPathname,
  currentSearch,
  hasPage,
  navigateBack,
  navigateTo,
  routeParams,
  routePathname,
  routeShare,
  routeTrail,
  setAppNavigator,
  type AppNavigator,
  type NavigateOptions,
} from './navigation/navigator.ts';
export { openFormAt } from './navigation/open-form.ts';
export { guardLeave, holdsLeave, leaveDocument, type LeaveGuard } from './navigation/leave-guard.ts';

export {
  getModuleDomain,
  setDependencyRegistry,
  type DomainRegistry,
} from './di/dependencies.registry.ts';

export { getQueryClient, setQueryClient } from './query/active-query-client.ts';
export {
  createMutation,
  createQueries,
  createQuery,
  mutationOptions,
  queryOptions,
  type CreateMutationOptions,
  type CreateMutationResult,
  type CreateQueryResult,
} from './query/svelte-query.ts';
export { isOffline, isRetrying, type RetryingQuery } from './query/retrying.ts';

export type {
  TextsPoint,
  ValuePoint,
  WidgetPoint,
  ZoneComponentOptions,
  ZonePoint,
  ZonePosition,
} from './widgets/widget-points.struct.ts';
export { point } from './widgets/point.ts';
export { default as WidgetZone } from './widgets/WidgetZone/WidgetZone.svelte';
export type { WidgetInjection } from './widgets/widget-injection.struct.ts';
export {
  setWidgetInjectionRegistry,
  type WidgetInjectionRegistry,
} from './widgets/widget-injection-registry.ts';
export { buildWidgetInjectionRegistry } from './widgets/build-widget-injection-registry.ts';
export { installWidgetInjectionsForTest } from './widgets/install-widget-injections-for-test.ts';
