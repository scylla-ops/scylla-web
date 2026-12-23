# Architecture

This document describes the structure of the Scylla frontend and the reasons for it. The Scylla
frontend is a Svelte 5 + TypeScript single-page application. A **core** loads **extensions**.
Each extension is built on **Clean Architecture**, with **TanStack Query** for async data.

The root `AGENTS.md` is the contract, and the `AGENTS.md` of each package and module make it concrete.
If this document and one of them do not agree, they are correct: update this document.

---

## 1. Overview

### 1.1 Core principles

- **The core knows no business.** It loads extensions, compiles their routes, runs the router and
  renders the shell frame. It does not know workspaces, permissions or the backend.
- **Everything is declared by modules.** Routes, sidebar links, DI, the shell parts and the
  access policy come from the modules of the extensions. There is no second list to keep in sync.
- **Dependencies point one way**, between packages and between the layers of a module. The
  rules are machine-checked (`pnpm depcruise`, `pnpm depcruise:cycles`).
- **Framework independence**: the domain layer does not import Svelte, gRPC or proto code.
- **Server state lives in TanStack Query**, never in a store.

### 1.2 Error handling — `ScyllaError`

A repository method returns `Promise<T>` and rejects with a `ScyllaError`. The gRPC transport
(`@platform/grpc`) makes each failed call into a `ScyllaError`, with the gRPC code (`code`) and
the decoded server message. A request that does not get to the server is `UNAVAILABLE`.

```typescript
export const secretQueries = {
  byProject: (projectId: string) =>
    queryOptions({
      queryKey: SECRETS_QUERY_KEY(projectId),
      queryFn: () => repository().listByProjectId(projectId),
    }),
};
```

There is no Result type. TanStack Query already holds the state of each call (`data`, `error`,
`status`): a Result would be made in the repository only to be thrown again in each `queryFn`.

`ScyllaError` extends `Error`. It has the code (`code`, `isNotFound`, `isForbidden`,
`isNetworkError`, `isTransient`) and a message for the user (`userMessage`). `ScyllaError.from`
reads any thrown value. It is in scylla-base `shared/utils/scylla-error.ts`. Other extensions get
it from `@scylla/base-sdk`.

The shell has the one error toast of the app (`reportQueryError`) and the retry policy
(`retryQueryError`: only `UNAVAILABLE` and `DEADLINE_EXCEEDED` are retried). A mutation that the
server refused because the item changed since it was read (`ABORTED`, `isConflict`) is told as a
conflict, and every query is invalidated so that the screen shows what the server has. What the
user typed stays.

---

## 2. Packages

The frontend is a pnpm workspace:

```
apps/web/                  @scylla/web       the build: the list of extensions, main.ts
packages/core/             @scylla/core      extension loader, route compilation, router, shell frame
packages/ui/               @scylla/ui        design system: primitives, composites, rune states, stores, i18n
sdks/core-sdk/             @scylla/core-sdk  the contract: @Extension, ScyllaModule, navigation, DI, query
sdks/scylla-base-sdk/      @scylla/base-sdk  the public API of scylla-base, for the other extensions
extensions/scylla-base/    @scylla/base      the Scylla product
```

### 2.1 Dependency direction

```
apps/web                 may import the core, the extension roots and the SDKs
  ↓
packages/core            imports core-sdk and ui — NEVER an extension or an extension SDK
extensions/<name>        imports core-sdk, ui and the SDKs of other extensions
                         — NEVER another extension, NEVER the core
  ↓
sdks/<name>-sdk          re-exports the barrels of one extension
sdks/core-sdk            imports ui only
  ↓
packages/ui              imports no other package
```

A package is reached only through the entry points of its `package.json` `exports`, never
through a deep path. `.dependency-cruiser.cjs` enforces this with the rules `ui-is-generic`,
`core-sdk-is-the-contract`, `core-knows-no-extension`, `extension-uses-sdks`, `sdk-is-the-door`
and `package-api-only`.

### 2.2 Start-up

`apps/web/src/main.ts` calls `startCore({ extensions, target })`. The list of extensions is in
`apps/web/src/extensions.ts`:

```typescript
export const extensions: readonly ExtensionClass[] = [ScyllaBaseExtension];
```

`startCore` (in `@scylla/core`) then:

1. calls `loadExtensions` to read and merge the extensions (§3.2);
2. registers the i18n catalogs of the core and of each extension;
3. installs the DI registry (`setDependencyRegistry`), the query client (`setQueryClient`, with
   the `onQueryError` handlers of the modules, after `mount()`) and the shell config;
4. initializes the locale before the first render, so no frame shows untranslated text;
5. installs the router as the app navigator (`setAppNavigator`) and mounts `App.svelte`.

`@scylla/core-sdk` holds the API (`navigateTo`, `getModuleDomain`, `createQuery`, …), and the core
installs its implementation. Thus an extension uses the router, the DI and the query client
without an import of the core.

---

## 3. Extensions

### 3.1 An extension is a class with `@Extension`

```typescript
@Extension({
  id: 'scylla-base',
  name: 'Scylla',
  version: '0.7.0',
  modules: [ShellModule, ...modules],
  catalogs: import.meta.glob<CatalogModule>('./**/locales/*/messages.ts'),
})
export class ScyllaBaseExtension {}
```

The manifest is `{ id, name, version, dependencies?, modules, catalogs? }`. The manifest names
the modules, and the modules carry everything else.

### 3.2 The loader

`loadExtensions` (`packages/core/src/loader/load-extensions.ts`) reads the `@Extension` of each
class and:

- orders the extensions by their `dependencies` (a dependency loads first; a cycle or a missing
  dependency is an error);
- makes sure that the ids of extensions, modules, mounts and nav sections are unique;
- makes sure that at most one module gives the `access` policy, and exactly one gives the
  `fallback` page;
- makes sure that each sidebar link names a declared nav section;
- merges everything into one router config, one shell config, one DI registry (module id →
  `domain`), the list of catalogs and the list of query error handlers.

A declaration that cannot work fails at start-up and in the tests, not on the page.

### 3.3 The `ScyllaModule` contract

Each module declares itself in `<feature>.module.ts`:

```typescript
const repository = new DefaultUserRepository(new UserServiceClient(grpcTransport.getTransport()));

export const UserModule = {
  id: 'user',
  domain: { userRepository: repository },          // the DI surface
  routes: {
    workspace: [                                // the mount where the route grafts
      {
        path: 'users',
        permission: Permission.LIST_USERS,         // the route guard AND the sidebar link
        breadcrumb: () => ({ label: msg`Users` }),
        page: () => import('./presentation/ui/admin/UserAdmin.page.svelte'),
        nav: { section: 'system', title: msg`Users`, icon: UsersIcon, order: 10 },
      },
    ],
  },
} satisfies ScyllaModule;
```

- `page` is a dynamic import. This keeps the pages out of the initial chunk.
- `permission` guards that page only. A child route (`children`) declares its own.
- `nav` makes a sidebar link. The link takes the URL and the permission of its route.
- Labels are `` msg`…` `` descriptors, so the module file stays a `.ts` file.
- Route parameters arrive as props of the page.

The **frame** is also declared by modules, with optional fields: `mounts`, `navSections`,
`access` (`can`, `ready`, `guard`), `shell` (sidebar footer, overlays, nav badge, breadcrumb and
link parameters, links of data in the second sidebar), `onQueryError` and `fallback`. In scylla-base, `ShellModule` declares all of
them.

A route's `permission` has the type that one extension registers on `Register` (scylla-base
registers `Permission` in `@platform/authz`). Until an extension registers a type, no route can
declare a permission. The core only gives the permission to the access policy.

### 3.4 SDKs: how an extension uses another one

An extension never imports another extension. It imports its SDK. `@scylla/base-sdk` re-exports
the barrels of scylla-base (`platform/authz`, `platform/context`, `platform/grpc`,
`ScyllaError` and each feature). scylla-base itself never imports its SDK.

If an extension needs something that the SDK does not export, export it from the `index.ts` of
the owner module.

### 3.5 Widget injections — changing another extension's UI

Full mechanism: `sdks/core-sdk/AGENTS.md`. The gist, for the architecture picture: a
**widget** (a component) opens **points** — a **zone** (receives components), a **text scope**
(overridable messages), a **value** (patchable data) — as a typed object it exports from its own
barrel:

```typescript
// a feature's presentation/<feature>.points.ts
export const loginPoints = {
  footer: point.zone<{ isPending: boolean }>(),
  texts: point.texts(loginMessages),
  fields: point.value<readonly FormItem<'identifier' | 'password'>[]>(),
};

// login.module.ts
export const LoginModule = { id: 'login', domain, routes, points: loginPoints } satisfies ScyllaModule;
```

A point is identified by its object. The module's `points` is how the loader finds a point's
owner, and names it `<module id>.<key>` (`login.footer`) in the errors.
There is deliberately no `declare module` augmentation here: a point is a value, reached by an
ordinary import through the owner's SDK, so the dependency is real and `dependency-cruiser`
sees it, and it works the same inside this monorepo or in a community extension's own
repository.

Another extension changes those points with a **widget injection** — an array of changes per
*intention* (a change the user sees), never per owner, grouping the components, texts and patches
that must exist together. It is listed with the shorthand property, so the key is the
constant's name; the loader names it `<extension id>/<key>`:

```typescript
export const EmailLoginWidgetInjection = [
  // The label, its placeholder and the description of the card all name the identifier.
  loginPoints.texts.override({
    identifier: msg`Email`,
    identifierPlaceholder: msg`you@example.com`,
    description: msg`Enter your email and your password.`,
  }),
  loginPoints.fields.patch(fields => /* turn the identifier field into an email input */),
];

@Extension({
  id: 'acme-auth',
  dependencies: ['scylla-base'],
  modules: [SignUpModule],
  widgetInjections: { EmailLoginWidgetInjection, SignUpLinkWidgetInjection },
})
export class AcmeAuthExtension {}
```

`widgetInjections` is a field of `@Extension`, not of a module: what it declares — a change to
*another* extension's UI — belongs to no module of its own. The loader (`mergeWidgetInjections`,
alongside `loadExtensions`) rejects, at start-up and in tests: a change to a point whose owner is
not a loaded module; a change to another extension's point when that extension is not listed in
`dependencies`; two injections that `replace` the same zone; two that override the same text.

The owner writes almost the code it writes with no points. A zone opens with one component —
`<WidgetZone point={loginPoints.footer} context={{ isPending }} />` — which renders whatever is
injected into it in the owner's own tree: an injected component reads the owner's Svelte context,
and one that throws is stopped by its own `<svelte:boundary>`. Texts keep `t(loginMessages.title)`: `t` finds
an override by the descriptor object (never by its id, which two modules with the same source
string share). Only a value point shows in the owner's code, as `resolve(value)`. A sign-up link that another
extension adds to `scylla-base`'s login page is the reference example this mechanism was built
against; `apps/web/src/__test__/login-widget-injections.test.ts` pins it with an example
extension declared in the test.

---

## 4. Inside scylla-base

```
extensions/scylla-base/src/
  scylla-base.extension.ts     the @Extension class
  shell/                       modules.ts (the feature list), ShellModule (the frame)
  features/                    runners, apps, dashboard, jobs, login, marketplace, membership,
                               workspace, pipeline, project, roles, secret, triggers, user
  platform/                    authz, context, grpc, legal, trackers, user-state
  shared/                      shared code with a business meaning (ScyllaError, status presentation)
```

### 4.1 Four layers, dependencies point down

```
shell/        imports features through their index.ts, and features/<x>/<x>.module.ts in modules.ts
  ↓
features/     import platform + shared — never the shell, never the internals of another feature
  ↓
platform/     cross-cutting capabilities with a domain — NEVER a feature
  ↓
shared/       shared code with a business meaning — no feature imports
```

Generic UI without a business meaning goes to `@scylla/ui`, not to `shared/`. The aliases
`@base/*`, `@platform/*` and `@shared/*` are for scylla-base only. The module graph has no cycle.

### 4.2 The `index.ts` is the public API

Other modules import a module only through its `index.ts`. The rest of the module is private.
A barrel must not export:

- the `<feature>.module.ts`. It creates the repository at import time, so a re-export pulls the
  gRPC client into the chunk of each consumer. Only `shell/modules.ts` imports it, by path.
- a Svelte component. Rollup cannot remove a component that a barrel re-exports. Export a loader
  (`export const loadJobsPage = () => import('./…/Jobs.page.svelte')`).

### 4.3 The mounts

`ShellModule` declares the mounts where the routes of the features graft:

| Mount | Path | What it adds |
|-------|------|--------------|
| `public` | `/` | nothing — e.g. `/login` |
| `app` | `/` | `AppLayout` (auth gate + workspace gate) and the core's shell frame |
| `workspace` | `/:workspaceSlug` | `WorkspaceSyncWrapper` |
| `project` | `/:workspaceSlug/projects/:projectId` | `ContextCleanerWrapper`, the "Project" crumb |

It also declares the nav sections (`workspace`, `system`), the access policy (`can`,
`authorizationReady`, `RequirePermission`), the shell parts, the query error handler and the
fallback page (a "page not found" text with a link to `/`).

---

## 5. Feature layer architecture

Each feature module has the same structure. Inside a feature, dependencies point inward:
`presentation → domain ← infrastructure`.

```
feature/
├── feature.module.ts    → the module declaration { id, domain, routes? } — private
├── index.ts             → the public API
├── AGENTS.md, README.md
├── domain/              → pure business logic: no Svelte, no gRPC, no proto
│   ├── repository/      → repository interfaces (the data contract)
│   ├── entities/        → one file per thing it manages, with an id ({Name}Entity) + its own types
│   ├── structs/         → a concept no entity owns: a value object, a vocabulary, a reference table
│   └── use-cases/       → optional — only when a use case orchestrates (§5.1)
├── infrastructure/      → flat
│   ├── default-feature.repository.ts   → repository implementation: gRPC call + mapping
│   ├── grpc-feature.mapper.ts          → proto ↔ domain (functions)
│   └── __test__/
├── locales/             → i18n catalogs (en/, fr/)
└── presentation/                   → one folder per role
    ├── <feature>.queries.ts        → query-key factories, queryOptions / mutationOptions
    ├── <feature>.points.ts         → the widget points, when needed
    ├── messages/                   → *.messages.ts: the texts of the views
    ├── presenters/                 → *.presenter.ts: domain data → what a view shows
    ├── mappers/                    → *.mapper.ts: a view format ↔ the domain, both ways
    └── ui/                         → Svelte only: components, states, attachments, effects,
                                      contexts, registries, columns
```

`ui/` holds Svelte only. A presenter, a mapper and the messages are plain TypeScript, in the
folder of their role, and never import `ui/` (`presentation-logic-knows-no-ui`): a reader knows
what a file does from its folder, and a presenter is tested without a component. A function of
the view goes by what it gives and what it needs, not by what it takes: a type of the domain →
`domain/`; plain TypeScript, from data of the domain or from the structures of a view →
`presenters/`; Svelte → `ui/`; no business meaning and two features use it → `@scylla/ui`. Inside `ui/`, a
state or an attachment is in the folder of the component that uses it, or of the component that
owns the concept when several use it: a view and its states are found, changed and deleted
together.

### 5.1 Domain layer

**Pure business logic, zero external dependencies.**

- **Repository interfaces** are the data contract of the module. Presentation calls them
  directly. They know nothing about gRPC or HTTP. Their input types live in the entity file of
  what they create or change, not beside the interface.
- **Types are sorted by concept, not by kind.** A concept has one file.
- **Entities** (`entities/*.entity.ts`, `{Name}Entity`) are the things that the feature manages
  and that the server designates by an id: a thing of the domain with a life cycle. The file of
  an entity also holds every type that exists only with it: the types it holds, its states, its
  inputs, its projections, its list and result wrappers, what the server tells about it, and
  its pure functions (a function that takes it, or creates one).
- **An aggregate root holds the rules on the entities it contains.** The pipeline keeps the ids
  of its nodes unique and their dependencies whole: `addNode`, `renameNode`, `removeNode` are in
  `pipeline.entity.ts`. What concerns one node only is in `pipeline-node.entity.ts`.
- **Structs** (`structs/*.struct.ts`, plain PascalCase) are concepts that stand alone and that
  no entity of the feature owns. A struct is one of three things: a **value object** with its
  own rules (`node-id.struct.ts`: `NodeId`, `nodeIdIssue`), a **vocabulary** that several
  entities or features share (`Permission`, `JobStatus`), or a **reference table** and its rules
  (`permission-catalog.struct.ts`). A struct holds nothing that tells what a screen shows: that
  is a presenter. There is no `utils/` folder in the domain.
- **Behavior is pure functions, not classes with methods.** `$state` makes plain objects and
  arrays deeply reactive, not class instances, and the structural sharing of TanStack Query
  works on JSON data: the data stays plain.
- **Use cases are optional.** A use case is necessary only when it does something that a
  repository method cannot do: orchestrate several calls, apply a business rule, or combine
  repositories. A class that only forwards to `repository.method(args)` is deleted. Examples:
  `UpdateRoleUseCase` (read → apply a pure entity function → save), `SavePipelineUseCase`
  (apply the rules of the server → create or edit).

#### Entities vs. structs

| | **Entity** (`entities/*.entity.ts`) | **Struct** (`structs/*.struct.ts`) |
|---|---|---|
| Question | "What *thing* does this feature manage, by an id?" | "What concept stands alone, owned by no entity?" |
| Identity | Yes — an `id` field, named `id` | No own identity. It can hold the id of something else (`Principal`) |
| Holds also | every type that exists only with the entity: `JobNodeExecution`, `RunnerState`, `CreateSecretInput`, `GrantableRole`, `ProjectList`, `CreatedApp`, `RunnerStats` | its own rules (validation, transitions) |
| Examples | `SecretEntity`, `RoleEntity`, `UserEntity`, `PipelineEntity` | `NodeId`, `Permission`, `PermissionScope`, `Principal`, `EffectivePermissions`, `JobStatus`, `OnboardingStatus` |
| Naming | `{Name}Entity` for a type with an identity, plain PascalCase for the others | plain PascalCase (no suffix) |
| One file per | entity (an aggregate root holds the entities it contains) | concept |

To place a type, ask first what it is about: it exists only with one entity → the file of that
entity (an input, a projection, a state, a result). Else the feature manages it by an id → an
entity file of its own. Else → a struct file. A snapshot that the server computes and a
reference to a thing of another module are structs, even when they hold an id. A vocabulary that
two features share goes to `shared/domain/structs/` when one cannot import the other.

```typescript
// secret.entity.ts — the read shape (metadata only; the value is write-only)
export interface SecretEntity {
  id: string;
  projectId: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

// ...and the input shapes that belong to it
export interface CreateSecretInput {
  projectId: string;
  name: string;
  value: string; // write-only, sent once, never returned
  description: string;
}
```

```typescript
// role.entity.ts — pure domain behavior
export const updateRole = (role: RoleEntity, changes: Partial<RoleEntity>): RoleEntity => {
  if (changes.name !== undefined && roleNameIssue(changes.name)) {
    throw new Error('Role name cannot be empty');
  }
  return { ...role, ...changes, id: role.id };
};
```

There are **no `*.model.ts` files**. The `Entity` suffix also makes the domain type different
from the proto type with the same bare name (aliased in mappers, e.g. `User as ProtoUser`).

### 5.2 Infrastructure layer

- **Repository implementation** (`Default{Entity}Repository`): calls the gRPC client and maps
  the response to domain types. Its constructor takes the generated client interface
  (`I{Service}ServiceClient`), which a test replaces with a fake.
- **Mappers** (`grpc-{entity}.mapper.ts`): proto ↔ domain. Pure functions, tested alone. The
  repository imports the module as a namespace: `import * as grpcUser from './grpc-user.mapper.ts'`.
- **Data sources**: only when a feature has two sources or more (a cache, a local store, a
  second transport). One data source per source, behind the same repository. With one source,
  a data source interface would only repeat the repository contract.

```typescript
export class DefaultUserRepository implements UserRepository {
  constructor(private readonly client: IUserServiceClient) {}

  public async getAll(): Promise<PaginatedList<UserEntity>> {
    const response = await this.client.listUsers({}).response;
    return grpcUser.toDomainList(response);
  }
}
```

The gRPC transport is `grpcTransport` from `@platform/grpc` (gRPC-Web, protobuf-ts).

### 5.3 Presentation layer

- **`*.queries.ts`** wraps the repository (or a use case) in `queryOptions` / `mutationOptions`.
  It is plain TypeScript. It gets its repository with `getModuleDomain`.
- **Components and ViewModels** run the options with `createQuery` / `createMutation` from
  `@scylla/core-sdk` — never from `@tanstack/svelte-query`.
- **A component never calls the domain directly.** Only a `*.queries.ts` or a
  `*.state.svelte.ts` calls `getModuleDomain`.

```typescript
const repository = () => getModuleDomain<typeof UserModule.domain>('user').userRepository;

export const USERS_QUERY_KEY = () => ['users'] as const;

export const userMutations = {
  create: () =>
    mutationOptions({
      mutationFn: (input: CreateUserInput) => repository().create(input),
      onSuccess: () => {
        toast.success(i18n._(ToastMessages.USER_CREATE));
        return getQueryClient().invalidateQueries({ queryKey: USERS_QUERY_KEY() });
      },
    }),
};
```

```svelte
<script lang="ts">
  import { createMutation } from '@scylla/core-sdk';
  import { userMutations } from '../user.queries.ts';

  const createUser = createMutation(() => userMutations.create());
</script>
```

Where the logic goes:

| Need | Solution | Where |
|------|----------|-------|
| Simple UI state (a toggle, a dialog, tabs) | `$state` | the `<script>` of the `.svelte` file |
| Page orchestration (queries + filters + pagination) | the state of the view (its ViewModel) | `<view>.state.svelte.ts`, beside the view |
| UI state with one responsibility | a state | `<responsibility>.state.svelte.ts`, beside its users |
| Synchronize with a system outside Svelte | an effect | `*.effect.svelte.ts`, beside its user |
| Read an outside API from rune code | an adapter | `*.adapter.svelte.ts` |
| Compute what a view shows or does, in plain TypeScript | a presenter | `presenters/*.presenter.ts` |
| Convert a view format and the domain, both ways | a mapper | `mappers/*.mapper.ts` |
| DOM measurement, native events, a third-party widget | an attachment (`{@attach}`) | `*.attachments.ts`, beside its user |

`$effect` is a last resort: use it only to synchronize with a system outside Svelte.

### 5.4 Dependency injection

There is no IoC container. The `<feature>.module.ts` creates the gRPC client and the
repository, and exposes the repository in `domain`. `loadExtensions` builds the registry (module id →
`domain`) from all the modules of all the extensions, and `startCore` installs it with
`setDependencyRegistry`. The `*.queries.ts` of the feature reads it:

```typescript
getModuleDomain<typeof UserModule.domain>('user').userRepository;
```

The repository is read at each call, so a test can replace the registry (`withRegistry`).

---

## 6. Data flow

### 6.1 Read flow

```
Component / ViewModel → createQuery(() => xQueries.y()) → queryFn
    → Repository (interface) → Default{Entity}Repository → gRPC client
    → T ← mapper ← proto response          (a failure: ScyllaError, from the transport)
    → TanStack Query cache
```

### 6.2 Write flow

```
Component → createMutation(() => xMutations.y()) → mutationFn → Repository
    → Default{Entity}Repository → gRPC client
    → onSuccess: getQueryClient().invalidateQueries({ queryKey: X_QUERY_KEY(...) }) → refetch
```

### 6.3 Query keys

Always use **factory functions**, so the queries and the invalidations stay in sync:

```typescript
export const JOBS_QUERY_KEY = (pipelineId: string) => ['jobs', 'pipeline', pipelineId] as const;
```

### 6.4 Batch loads

To prevent N+1 queries, use `createQueries`. For example, the pipeline dashboard loads the recent
jobs of each pipeline on the page:

```typescript
const fanOut = $derived(jobsByPipelinesQueries(pipelineIds));
const jobResults = createQueries(() => ({ queries: fanOut.queries }));
const jobs = $derived(fanOut.combine([...jobResults]));
```

A query that another feature imports through the barrel runs outside the route guard of its
owner. Thus it checks the permission itself: `jobsByPipelinesQueries` sets
`enabled: authorizationReady() && can(Permission.LIST_JOBS_BY_PIPELINE)`.

---

## 7. Routing

The router is written in the project, in `@scylla/core` (no router library). The declaration
types are in `@scylla/core-sdk`.

- **Compilation** (`routing/compilation/`): `compileRoutes` flattens the routes of all the modules
  of all the extensions, under their mounts, into one table of full paths sorted by specificity.
  `navEntriesFor` makes the sidebar links from the `nav` of the routes.
- **Runtime** (`routing/runtime/`): `createAppRouter` matches the location, resolves redirects,
  and gives the navigator that `navigateTo`, `routeParams` and `routeTrail` use.
- **View** (`routing/view/`): renders the layout, the wrappers, the shell frame and the page.

A page with a `permission` renders inside the `guard` of the access policy (scylla-base:
`RequirePermission`). A URL that no route matches renders the `fallback` page. The breadcrumbs
come from the `breadcrumb` of each route and mount.

Inside scylla-base, navigate with `scyllaNavigate` or `navigateTo` from `@platform/context`.
Another extension uses `navigateTo` from `@scylla/core-sdk`. Never import the router.

---

## 8. Shared patterns

These are in `@scylla/ui` (entry points `@scylla/ui`, `@scylla/ui/primitives`, `@scylla/ui/state`,
`@scylla/ui/stores`, `@scylla/ui/i18n`, `@scylla/ui/utils`, `@scylla/ui/structs`).

### 8.1 Selection — `createSelection(key)`

A generic selection over one `selectionStore`, keyed by feature:

```typescript
const selection = createSelection('pipelines');
selection.selectedIds;
```

`DataTable` (row click) uses it. There is no selection store per feature.

A list with a bulk action uses `createFeatureSelection(key, () => ids, { deleteItem })`, which gives
the props of `FeatureHeader` (count, clear, delete). Its getter gives only the rows on the screen. A
new list starts with nothing selected, and a row that leaves the list (another page, a filter, a
refresh) is no longer selected. Thus a bulk action never takes an item that the person does not see.

### 8.2 List header — `FeatureHeader`

The standard header of a list page: the title with the count, a button to clear the selection,
a delete button with a confirmation dialog that names the count and the kind of the items, and a
create button.

### 8.3 Forms — `ScyllaForm`, `FormDialog`, `createFormState`

A declarative form from `FormItem[]` definitions:

```typescript
const items: readonly FormItem<'name' | 'org'>[] = [
  { id: 'name', label: t(messages.name), type: FormItemType.Input, inputType: 'text' },
  { id: 'org', label: t(messages.org), type: FormItemType.Select, options: [...] },
];
```

- **`ScyllaForm`**: a standalone form.
- **`FormDialog`**: `ScyllaForm` inside a `ScyllaDialog`, with Cancel / Submit buttons.
- **`createFormState(() => items)`**: values, change handler, reset, validation.
- Both components are generic over the item ids: `onSubmit` receives `FormValues<TId>`. Thus a
  typo in a field name is a compile error.

### 8.4 Modals — `ScyllaDialog`

Use `ScyllaDialog` for each modal, never `Dialog` + `DialogContent` directly. It rebuilds its
content at each opening, so a form resets without an effect.

### 8.5 Pagination — `createPagination(options)`

Local page state, merged with the `totalCount` / `totalPages` of the server. With
`responsive: true`, the page size comes from the measured height of the container and of its rows
(`measure` attachment), and `isPageSizeReady` is false until the measure is done. When the page
size changes, the first row on screen stays on screen. A list that the client reads whole is cut
with `pageOf` (`@scylla/ui/structs`): the page size is then not in the query key.
`setPageSize` takes a size the person picked (`PAGE_SIZE_OPTIONS`), or `auto` to follow the measure
again; `PaginationSlot` shows the picker when it gets `pageSizeChoice` and `onPageSizeChange`.

---

## 9. Global state

| Store | Package | Purpose |
|-------|---------|---------|
| `contextStore` | scylla-base `@platform/context` | Current workspace, project and pipeline |
| `permissionsStore` | scylla-base `@platform/authz` | Effective permissions of the user |
| `selectionStore` | `@scylla/ui/stores` | Generic row selection, keyed by feature |

The stores are framework-free (`createStore`). Rune code reads a store with `toRune(store)`.
All other state is in TanStack Query (server state) or in local `$state` (component state).
Do not copy query data into a store or into `$state`.

---

## 10. i18n

Lingui 6. `lingui extract` does not read `.svelte` files: declare each message with `` msg`…` ``
in a `*.messages.ts` beside its component, and render it with `t()` from `@scylla/ui/i18n`.
Catalogs are per module (`locales/{en,fr}/messages.po`). Each package registers its catalogs:
`@scylla/ui` and the core their own, each extension through `@Extension({ catalogs })`. The
runtime merges them into one map, so `pnpm i18n:collisions` must stay at zero.

---

## 11. Tech stack

| Technology | Purpose |
|------------|---------|
| Svelte 5 (runes) | UI rendering — a static SPA, no SvelteKit |
| TypeScript 7 (`tsc`) + 6 (tool API) | Type safety |
| TanStack Query 5 (`@tanstack/svelte-query`) | Server state, caching, mutations |
| TanStack Table 9 | Data tables |
| Router written in `@scylla/core` | Routing |
| Lingui 6 | Internationalization (en, fr) |
| gRPC-Web (protobuf-ts) | Backend communication |
| bits-ui | UI component primitives (adapted from shadcn/ui) |
| lucide (`@lucide/svelte`) | Icons |
| svelte-sonner | Toasts |
| `@xyflow/svelte` | Graphs |
| CodeMirror 6 | Code editor |
| Tailwind CSS 4 | Styling |
| Vite 8 | Build tool |
| Vitest + Testing Library | Tests |
| dependency-cruiser | Architecture rules |

No SvelteKit, on purpose: `dist/` is embedded in the Rust binary (`rust-embed`), which serves it
as static files. There is no Node runtime in production, so no server routes and no SSR. The
router is written in `@scylla/core` for the same reason: the routes are declared by the modules
of the extensions, which no file-based router can read.
