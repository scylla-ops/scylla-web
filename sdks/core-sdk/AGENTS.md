# `@scylla/core-sdk` — agent guide

The contract between the core and the extensions: what an extension imports to declare itself,
its routes and its shell parts, and the runtime API the core installs at start-up
(navigation, DI, the query client).

**Package** `sdks/core-sdk` · entry `@scylla/core-sdk` (one barrel)

## Import rules

- May import `@scylla/ui` only (`core-sdk-is-the-contract`, error). **Never `@scylla/core`,
  never an extension.**
- Every extension and the core import it — through `@scylla/core-sdk`, never a deep path
  (`package-api-only`, error).

## Public API

| Group | Exports |
|---|---|
| Extension | `Extension` (the class decorator), `extensionOf`, `ExtensionManifest`, `ExtensionClass`, `installedExtensions`, `setInstalledExtensions` |
| Module | `ScyllaModule`, `ModuleRoute`, `ModuleRoutes`, `NavLink`, `NavLinkAction`, `NavGroup`, `PageLoader`, `PageComponent`, `RouteMount`, `RouteParams`, `RouteShare` (the share button of the top bar), `RouteSource` |
| Shell parts of a module | `AccessPolicy`, `NavSectionDefinition`, `ShellContributions`, `SecondSidebarLink` (with its `SecondSidebarSection`, `SecondSidebarSectionAction` and `SecondSidebarStatus`), `QueryErrorHandler`, `QueryRetryPolicy`, `MountDefinition`, `LayoutComponent`, `RouteWrapper` |
| Crumbs | `BreadcrumbFn`, `BreadcrumbParams`, `Crumb`, `TrailCrumb` |
| Permission type | `Register` (augmented by one extension), `RoutePermission` |
| Navigation | `navigateTo`, `openFormAt` (a "+" or a command that opens a form: it asks the draft of the open page first, and adds no history entry on it), `navigateBack`, `currentPathname`, `currentSearch`, `hasPage`, `routePathname`, `routeParams`, `routeShare`, `routeTrail`, `setAppNavigator`, `AppNavigator`, `Redirect`, `navLinks`, `setNavLinks`, `AppNavLink`, `guardLeave`, `holdsLeave`, `LeaveGuard` |
| Commands of the bar | `CommandDefinition`, `GoCommand`, `CreateCommand`, `ChoiceCommand`, `ToggleCommand`, `ConfirmCommand`, `CommandBase`, `CommandForm`, `CommandFormProps`, `commandForm` |
| DI | `getModuleDomain`, `setDependencyRegistry`, `DomainRegistry` |
| Query | `createQuery`, `createMutation`, `createQueries`, `queryOptions`, `mutationOptions`, `getQueryClient`, `setQueryClient`, `isRetrying`, `isOffline`, `RetryingQuery` |
| Widgets | `point`, `WidgetZone`, `WidgetPoint`, `ZonePoint`, `TextsPoint`, `ValuePoint`, `ZoneComponentOptions`, `ZonePosition`, `WidgetInjection`, `installWidgetInjectionsForTest` |
| Widgets (core wiring) | `buildWidgetInjectionRegistry`, `setWidgetInjectionRegistry`, `WidgetInjectionRegistry` |

## Layout

```
src/
  index.ts
  extension/  extension.decorator.ts   @Extension, extensionOf, ExtensionManifest
              installed-extensions.ts  the manifests the core loaded, for a page that lists them
              contributions.struct.ts  AccessPolicy, NavSectionDefinition, ShellContributions, SecondSidebarLink, SecondSidebarSection, SecondSidebarSectionAction, SecondSidebarStatus, QueryErrorHandler, QueryRetryPolicy
              register.struct.ts       Register, RoutePermission
              command.struct.ts        the commands of the search bar, one type per kind
  routing/    scylla-module.struct.ts  ScyllaModule, ModuleRoute, NavLink, NavGroup (links of one group fold under one item)
              mount.struct.ts, route.struct.ts, crumb.struct.ts, Redirect.svelte
  navigation/ navigator.ts             the AppNavigator the core installs, and its readers
              leave-guard.ts           guardLeave (a page asks before the user leaves it, also at a reload), holdsLeave (the router), leaveDocument (the sign-out)
              nav-links.ts             the sidebar links of all extensions, for the search bar
  di/         dependencies.registry.ts
  query/      active-query-client.ts, svelte-query.ts
              retrying.ts              isRetrying: a query fetches again after a failure that its observer saw. isOffline: a query with no data waits for the network
  widgets/    widget-points.struct.ts        WidgetPoint, ZonePoint, TextsPoint, ValuePoint, WidgetInjectionItem (internal)
              point.ts                       point.zone / point.texts / point.value
              widget-injection.struct.ts     WidgetInjection
              widget-injection-registry.ts   WidgetInjectionRegistry (keyed by point object), setWidgetInjectionRegistry
              build-widget-injection-registry.ts  buildWidgetInjectionRegistry — load order + conflict checks, for the loader and the tests
              widget-zone.presenter.ts       resolveZone (pure, internal)
              WidgetZone/WidgetZone.svelte   WidgetZone — opens a zone in the owner's markup
              load-injected-component.ts     one cached promise per RegisteredComponent
              report-widget-injection-error.ts
              install-widget-injections-for-test.ts  installWidgetInjectionsForTest
```

## `@Extension` — the only thing an extension must write

```typescript
@Extension({
  id: 'acme-auth',
  name: 'Acme Auth',
  version: '1.0.0',
  dependencies: ['scylla-base'],
  modules: [BillingModule],
  catalogs: import.meta.glob<CatalogModule>('./**/locales/*/messages.ts'),
})
export class AcmeAuthExtension {}
```

- The decorator puts the manifest on the class. `apps/web` lists the classes; the core reads
  them with `extensionOf`. Nothing registers itself as a side effect of an import.
- It is a **standard** decorator (no `experimentalDecorators`). Oxc, the transformer of Vite,
  does not lower it: the Babel pass of `tooling/vite.ts` (`babelTransforms`) does, for the dev
  server, the build and the tests.
- Everything else is **in the modules**, with one exception: `widgetInjections` (below) is a
  field of `@Extension` itself, not of a module — it changes another extension's UI, which is
  not what any one module owns. A feature module declares `domain` and `routes`, with its
  sidebar links in `nav` (one link, or a list with one link per value of a parameter,
  `NavLink.params`). `NavLink.action` (`{ label, path, permission? }`) is the "+" at the end of the
  row: `path` is added to the URL of the link (`/new`, `?add`). The module that builds the frame (scylla-base: `ShellModule`) declares
  `mounts`, `navSections`, `access`, `shell`, `onQueryError`, `onQueryRetry` and `fallback`.

## Widgets — letting one extension change another's UI

A **widget** is a component that opens **points**: a **zone** (receives components), a **text
scope** (messages that can be overridden) or a **value** (data that can be patched). The owner
defines its points once, as values — never a `declare module` — and its module lists them:

```typescript
// a feature's presentation/<feature>.points.ts
export const loginPoints = {
  footer: point.zone<{ isPending: boolean }>(),
  texts: point.texts(loginMessages),
  fields: point.value<readonly FormItem<'identifier' | 'password'>[]>(),
};

// login.module.ts — the module lists them: the loader names them `login.<key>`
export const LoginModule = { id: 'login', domain, routes, points: loginPoints } satisfies ScyllaModule;
```

A point is identified by its object, never by a string: the registry is keyed by it, so two
points cannot collide. `points` on the module is how the loader finds a point's owner (for the
`dependencies` check) and names it `<module id>.<key>` in the errors. A point that no module
lists cannot be changed: an injection on it fails at start-up. The feature's barrel exports
`loginPoints`; the SDK re-exports it through the feature's barrel like everything else.
The owner renders them with almost the code it writes with no points:

```svelte
<WidgetZone point={loginPoints.footer} context={{ isPending: state.isPending }} />  <!-- opens the zone -->
{t(loginMessages.title)}                                             <!-- `t` applies the overrides -->
```
```typescript
const items = $derived(loginPoints.fields.resolve([/* … */]));
```

- **A texts point opens `msg` descriptors only.** `t()` finds an override by the descriptor
  *object*, not by its id: the id is a hash of the source string, so another "Password" elsewhere
  in the app is not changed. A message with a placeholder is a function and stays closed — open a
  subset object if a messages file has some (`point.texts({ title: m.title })`).
- **A zone opens with `<WidgetZone point={…} context={…}>`** (`@scylla/core-sdk`). Its children
  are the owner's own content, which a `replace` takes the place of (it is then not mounted). The
  injected components get `context` as a prop and follow it without a remount. They render in the
  owner's tree, so they read its Svelte context (`useSidebar()`, a `DataTable` layout): never
  mount them with `mount()`, which starts a tree with no parent. Each one is in its own
  `<svelte:boundary>`: one that throws is logged and renders nothing. The zone is a
  `display: contents` element with `data-widget-zone="<module id>.<key>"`.

A **widget injection** is what another extension declares to change those points — components,
texts, patches, grouped by intention, never by owner. It is an array of changes, listed on
`@Extension` with the **shorthand property**, **not** on a module. The key is the constant's
name, and the loader names the injection `<extension id>/<key>`: unique by construction, and
safe from minification (an object key is a string in the bundle).

```typescript
@Extension({
  id: 'acme-auth',
  modules: [SignUpModule],
  widgetInjections: { EmailLoginWidgetInjection, SignUpLinkWidgetInjection },
})
export class AcmeAuthExtension {}
```
```typescript
export const EmailLoginWidgetInjection = [
  // `msg` inline: an injection is a `.ts`. The description names the identifier too: override both.
  loginPoints.texts.override({ identifier: msg`Email`, description: msg`Enter your email.` }),
  loginPoints.fields.patch(fields => /* … */ fields),
];
```

- **Declare the owner extension in `dependencies`.** `loadExtensions` rejects a change to a
  point whose owner is not a loaded dependency (or the contributor's own extension).
- **One `replace` per zone, one override per message, across the whole app.** A second one
  fails at start-up, naming both injections and their extensions.
- **Testing your own injection** (in this repo or outside it):
  `installWidgetInjectionsForTest({ EmailLoginWidgetInjection })` installs it with
  no owner/dependency check — render your component, read the overridden
  texts, resolve the patched value. The stricter path (the one `loadExtensions` actually runs)
  is `test/render.ts`'s `withWidgetInjections`, for this repo's own tests.

## `Register` — the type of a route's `permission`

The core does not know what a permission is. The extension that owns access control augments
`Register`, and from then on `ModuleRoute.permission` has its type:

```typescript
declare module '@scylla/core-sdk' {
  interface Register { permission: Permission }
}
```

scylla-base does it in `platform/authz/presentation/authorization.ts`. Only one extension may:
two augmentations with different types do not compile.

## Runtime API — installed by the core

`setAppNavigator`, `setDependencyRegistry`, `setQueryClient`, `setInstalledExtensions` and
`setNavLinks` are called by `startCore`, once. Extensions only read: `navigateTo`, `routeParams`,
`getModuleDomain`, `createQuery`, `installedExtensions`, `navLinks`.

- **`guardLeave(guard)` lets a page ask before the user leaves it.** One guard at a time; it
  returns the function that removes it. The guard gets `leave` and returns `true` to hold the
  navigation, then calls `leave` to go on, or never. While it is there, a reload shows the prompt
  of the browser. The router calls `holdsLeave`; a full load that the user asks for (the sign-out)
  goes through `leaveDocument`, which asks once. Install
  the guard only while the page needs it (in an `$effect`), and remove it in the cleanup: a guard
  that stays holds every navigation of the app.
- **`DomainRegistry` is untyped per module — on purpose.** If it named each module's domain,
  every feature would depend on every other one. A feature pins the type on its side:
  `getModuleDomain<typeof XModule.domain>('x').xRepository`. **Only a `*.queries.ts` or a
  `*.state.svelte.ts` calls it**, and only with its own module id.
- **Import `createQuery` / `createMutation` from `@scylla/core-sdk`, never from
  `@tanstack/svelte-query`.** The originals read the client from the Svelte context, and no
  component puts one there (`no-restricted-imports`).
- **`@tanstack/svelte-query` pins `@tanstack/query-core` to an exact version.** Every
  `package.json` that names `@tanstack/query-core` names the same version. Two copies fork the
  cache silently.
- `getQueryClient()` falls back to a plain client until the core installs the app's. A test
  installs its own with `withQueryClient()` (`test/render.ts`, `retry: false`).
- **A load error stays on screen during its retry: use `isRetrying(query)`.** A fetch that starts
  with no data sets `status: 'pending'` and `error: null` (`@tanstack/query-core`, `fetchState`), so
  a page that reads `isError` and `isLoading` shows its skeleton again after "Try again". Write
  `const retrying = $derived(isRetrying(query))`, give the error branch `|| retrying`, each loading
  branch before it `&& !retrying`, and `ErrorState` `{retrying}`. It is false at the first load
  and for a new visit on a query in error in the cache. A ViewModel that hides its query applies
  the rule in its own `isError` and `isLoading` getters.
- A `QueryErrorHandler` gets `showsOwnError` when the page shows the error, and `repeated` when the
  last fetch of this query failed too and the user was told. A handler that tells the user does not do it for `repeated`.
- **The flags of `meta` belong to a place, not to the query.** Two places can read one query, and
  `query.meta` is the one of the last that mounted. The cache of the app reads the `meta` of each
  mounted `createQuery` that is enabled: one `toastsLoadError` is enough for the toast, and
  `showsOwnError` counts only when each place has it.
- `installedExtensions()` is empty until the core starts. Read it per call, never at import
  time: the modules load before `startCore` installs it.
- `routeParams()` and `routeTrail()` are empty until a router is installed; `currentPathname()`
  falls back to `window.location`.
- **A `Crumb` gives one name.** `label` is the name of the page or of its entity (a pipeline, a
  job), never "Pipeline" with a name after it. `tooltip` adds a text on hover and on focus, e.g.
  the full id of a job when `label` is a short id. `replacesParent: true` takes the place of the
  route crumb before it, e.g. a second step of a page that keeps the trail of its first step. The
  core builds the trail of the top bar from the rail, the second sidebar and these crumbs
  (`packages/core/AGENTS.md`).
- **A crumb with `locked` is a text, not a link**: the user cannot open its page. The crumb function
  decides it, with the permission of the page.
- **The trail has its own parts in `ShellContributions`.** `NavSectionDefinition.icon` is the root
  of the trail for a section with `noRailItem` (the icon of the control that opens it).
  `trailEntityIcons` gives the icon of the entity crumb of a section with `within`, keyed by the id
  of that section: `undefined` while it is not known (a skeleton shows). `secondSidebarPanelCrumbs`
  names the selected row of a panel, on a wide screen and on a phone.

## Failure modes

| Error | Cause |
|---|---|
| `No navigator installed` | a test navigates without `installTestNavigator` |
| `No dependency registry set` | a test did not install a registry (`withRegistry`) |
| `No module registered under id "x"` | the module is in no extension, or the id is misspelt |
| `X has no @Extension decorator` | a class in `apps/web/src/extensions.ts` is not decorated |
| `The point "x" is also listed as "y"` | one point object is in the `points` of two modules (or twice in one) |
| `The injection "ext/key" changes a point that no loaded module lists in its \`points\`` | the owner module forgot `points`, or it is not loaded |
| `… add "owner" to the dependencies of ext` | an injection changes a point of an extension not listed in its own `dependencies` |
| `Only one injection may replace the zone "x": …` / `Two injections override the text "x": …` | two injections conflict — thrown by `mergeWidgetInjections` (`@scylla/core`) at start-up and in tests |

## Before done

`pnpm typecheck && pnpm test && pnpm lint && pnpm depcruise && pnpm depcruise:cycles` — all
clean. A change here is a change for every extension: keep it additive.
