export { startCore, type StartOptions } from './start-core.ts';
export { loadExtensions, type LoadedApp } from './loader/load-extensions.ts';
export { mergeWidgetInjections } from './loader/merge-widget-injections.ts';
export {
  compileRoutes,
  type AppRouterConfig,
  type CompiledRoute,
  type RouteTable,
} from './routing/compilation/compile-routes.ts';
export { createAppRouter } from './routing/runtime/app-router.ts';
export { default as RouterView } from './routing/view/RouterView/RouterView.svelte';
export { createAppQueryClient } from './query/query-client.ts';
export { setShellConfig } from './shell/shell-config.ts';
