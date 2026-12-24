# Scylla Frontend — AGENTS.md

> The root agent guide. Humans: start with [CONTRIBUTING.md](CONTRIBUTING.md).

Svelte 5 + TypeScript frontend for Scylla: a **core** that loads **extensions**, each built on **Clean Architecture** with **TanStack Query** for async data. This file is the contract for working in this codebase — follow it. Full references: `docs/architecture.md` and `docs/naming-conventions.md`.

---

## Read the module's `AGENTS.md` first

**Every package and every module has an `AGENTS.md` at its root.** Before writing or changing
code in one,
read that file. It is written for you, and it holds what this document cannot: that module's
exact public API, its repository methods, its routes and permissions, its file map, and the
specific mistakes that module invites.

```
apps/web/AGENTS.md                                       the build: the list of extensions
packages/core/AGENTS.md                                  loader, router, shell frame
packages/ui/AGENTS.md                                    design system: primitives, composites, stores, i18n
catalog/AGENTS.md                                        the visual catalog of @scylla/ui (Storybook)
sdks/core-sdk/AGENTS.md                                  the extension contract: @Extension, ScyllaModule, DI, query
sdks/scylla-base-sdk/AGENTS.md                           the public API of scylla-base for other extensions
extensions/scylla-base/AGENTS.md                         the Scylla extension
extensions/scylla-base/src/features/<feature>/AGENTS.md  the 15 business modules
extensions/scylla-base/src/platform/<capability>/AGENTS.md   authz, context, grpc, legal, trackers, user-state
extensions/scylla-base/src/shell/AGENTS.md               module list, ShellModule, Scylla shell parts
extensions/scylla-base/src/shared/AGENTS.md              shared code with a business meaning
```

- Touching one module → read its `AGENTS.md`.
- Touching several → read each one. Cross-module work is where the rules bite hardest.
- Consuming another module's query or type → read *its* `AGENTS.md` to find what the barrel
  actually exports, instead of guessing or deep-importing.

This file (the root `AGENTS.md`) stays authoritative for anything that spans the whole codebase — layering, naming,
Svelte rules, the commands below. A module's `AGENTS.md` never contradicts it; it makes it
concrete. **If you find a contradiction, this file wins and the module's `AGENTS.md` is stale — fix it.**

Each module also has a **`README.md`**, written for humans: what the module is for, and the
reasoning behind how it is built. Read it when you need the *why*; `AGENTS.md` gives you the
*what*. The root [`README.md`](README.md) links to all of them.

**Keep both current.** Changing a module's public API, routes, permissions, repository contract
or structure means updating its `AGENTS.md` in the same change — and its `README.md` too when
the reasoning changed, not just the code.

---

## Commands

Package manager is **pnpm** (`pnpm@11.1.2`), as a workspace (`pnpm-workspace.yaml`). Run all
commands from the **repository root**: one toolchain (Vite, Vitest, ESLint, dependency-cruiser,
Lingui) covers every package. `vite.config.ts` builds `apps/web` into `dist/`.

| Command | Purpose |
|---------|---------|
| `pnpm dev` | Run prebuild + Vite dev server |
| `pnpm build` | prebuild + typecheck + production build |
| `pnpm typecheck` | `tsc -b && svelte-check` — `tsc` cannot see `.svelte` files, `svelte-check` can |
| `pnpm test` | Vitest, single run — **must be green** |
| `pnpm test:watch` | Vitest in watch mode |
| `pnpm test:file <path>` | Run one test file. The path can be a part of the file name. With no path, this runs all tests |
| `pnpm test:name "<name>" <path>` | Run the tests with this name in this file. With no path, this loads all test files |
| `pnpm test:dir <folder>` | Run all tests in one folder or package |
| `pnpm test:changed [<ref>]` | Run the tests linked to the uncommitted files. With a ref, also the tests linked to the commits after this ref |
| `pnpm coverage` | Vitest + v8 coverage, enforces the thresholds in `vite.config.ts` |
| `pnpm lint` | ESLint, `--max-warnings 0` (warnings are errors). About 30 s. The script sets an 8 GB heap |
| `pnpm lint:fix` | ESLint with `--fix` |
| `pnpm gen-proto` | Generate gRPC/protobuf-ts clients |
| `pnpm extract` / `pnpm compile` | Lingui: extract messages (`--clean`, drops obsolete entries) / compile catalogs |
| `pnpm depcruise` | Architecture rules: layer direction **and** public-API surface — **must be clean** |
| `pnpm depcruise:cycles` | Module dependency cycles — **must be zero** |
| `pnpm i18n:collisions` | Same msgid translated differently in two catalogs — **must be zero** |
| `pnpm check:authors <range>` | No AI agent as author, committer or co-author of a commit in the range — **must be clean** |
| `pnpm tokens:export` | Write `packages/ui/tokens/` (the design tokens for Figma) from `styles.css`. Run it after a change of a token |
| `pnpm tokens:check` | The token files are the export of `styles.css` — **must be clean** |
| `pnpm ui:catalog` | The visual catalog of `@scylla/ui` (Storybook) on <http://localhost:6006> |
| `pnpm ui:catalog:build` | Type-check and build the catalog, as CI does. Not part of the gates above |

**Which tests to run.** While you write code, run one file: `pnpm test:file <path>`. Before a push,
run the changed tests: `pnpm test:changed origin/<base>`, where `<base>` is the target branch of
the PR. CI runs the whole suite. `test:changed` does not select a test that reads source from the
disk, for example `title-font.test.ts`, because it has no import edge.

- These four commands do not measure coverage. They need no Node flag.
- They keep the transformed modules in `node_modules/.vitest-cache`, so the second run of a file is
  faster. If you change `svelte.config.js`, `lingui.config.js` or a `tsconfig` file, clear the cache:
  `pnpm exec vitest --clearCache`.
- The name of `pnpm test:name` is a regular expression. If no test has this name, all tests are
  skipped and the exit code is 0. Read the count.
- A change to a part that many tests use, for example a primitive of `packages/ui`, selects many
  tests. To run fewer, add a folder: `pnpm test:changed --dir packages/ui`. A change to
  `test/setup.ts` or `vite.config.ts` selects all tests. A change to a `package.json` selects no test.

> `depcruise:cycles` is **not** redundant with `depcruise`'s `no-circular`. That rule works on the
> *file* graph; a cycle can exist between two folders with no file in a loop (`a/x.ts → b/index.ts`,
> `b/y.ts → a/index.ts`, where `b/index.ts` never reaches `y.ts`). `scripts/check-module-cycles.mjs`
> collapses the graph to module granularity and runs Tarjan, which is what catches those. Verified:
> `no-circular` misses that case, the script reports it. Keep both.

**Two TypeScript versions are installed.** `@typescript/native` is TypeScript 7 and gives the
`tsc` command. `typescript` is an alias of `@typescript/typescript6`. TypeScript 7 has no stable
JS API before 7.1, so `svelte-check`, `typescript-eslint` and `dependency-cruiser` use the
TypeScript 6 API. Do not replace the alias with `typescript@7`: these tools stop working. Remove
the alias when TypeScript 7.1 and these tools support the new API.

`prebuild` = `gen-proto` + `extract` + `compile`, and runs before `dev` and `build`. **Do not hand-edit generated proto code or compiled locale `messages.ts` files** — regenerate them.

Before considering work done: `pnpm typecheck`, `pnpm test:changed origin/<base>`, `pnpm lint`, `pnpm depcruise`,
`pnpm depcruise:cycles` and `pnpm i18n:collisions` must all pass clean (zero warnings, zero
failures, zero violations, zero cycles, zero collisions). CI runs all six, with the whole suite of
tests, and also checks that
no commit of the branch names an AI agent as author or co-author (`pnpm check:authors`).

**After moving any component between modules**, run `node scripts/restore-translations.mjs` —
Lingui catalogs are per-module and keyed by source string, so `extract` silently drops the
French translation of anything that moved. Confirm with `--dry-run` that nothing is left.

---

## Architectural Rules (non-negotiable)

### Packages: a core, extensions, and SDKs between them

```
apps/web                  the product build: the list of @Extension classes, main.ts.  May import
                          the core, extension roots and SDKs.
  ↓
packages/core             loads the extensions, compiles their routes, runs the router, renders the
  (@scylla/core)          shell frame.  MUST NEVER import an extension or an extension SDK.
extensions/<name>         what the app does: scylla-base = the Scylla product.  May import core-sdk,
  (@scylla/base, …)       ui and other extensions' SDKs — never another extension, never the core.
  ↓
sdks/<name>-sdk           the public API of an extension, for the others (@scylla/base-sdk).
sdks/core-sdk             the extension contract (@scylla/core-sdk).  Imports ui only.
  ↓
packages/ui               the design system (@scylla/ui).  Imports no other package.
```

A package is reached through the entry points of its `package.json` `exports`, never through a
deep path. Enforced in `.dependency-cruiser.cjs`, all `error`: `ui-is-generic`,
`core-sdk-is-the-contract`, `core-knows-no-extension`, `extension-uses-sdks`, `sdk-is-the-door`,
`package-api-only`.

- **An extension is a class with `@Extension`** (`@scylla/core-sdk`), listed in
  `apps/web/src/extensions.ts`. Its manifest is `{ id, name, version, dependencies?, modules,
  catalogs? }` — the modules carry everything else (see "The `ScyllaModule` contract").
- **The core knows no business.** No workspace, no `Permission` enum, no backend. What the
  frame shows (sections, links, header, footer, gate, guard, error policy) comes from modules.
- **An extension reaches another one only through its SDK.** `@scylla/base-sdk` re-exports the
  barrels of scylla-base; scylla-base never imports it.

### Modules inside an extension (scylla-base)

The modules of scylla-base have **four layers, and dependencies only ever point down**:

```
shell/                    the module list (modules.ts) and ShellModule: mounts, sidebar sections,
                          access policy, shell parts.  May import features through their index.ts.
  ↓
features/                 the business modules.  May import platform + shared, never the shell,
                          and never another feature's internals.
  ↓
platform/                 cross-cutting capabilities that own a domain: authz, consent,
                          context, grpc, legal, trackers, user-state.
                          MUST NEVER import a feature.
  ↓
shared/                   shared code with a business meaning (ScyllaError, status presentation).
                          Generic UI goes to @scylla/ui.
```

The aliases `@base/*`, `@platform/*` and `@shared/*` resolve inside scylla-base and are for
scylla-base only. This is machine-enforced (`.dependency-cruiser.cjs`), not a convention.
**The module graph is cycle-free and must stay that way** — `pnpm depcruise:cycles` is a CI gate.

### Every module is reached through its `index.ts` — nothing else

A module's `index.ts` **is** its public API. Everything else in it is private and free to move.

```typescript
import { projectQueries } from '@base/features/project';                                   // ✅ the public API
import { projectQueries } from '@base/features/project/presentation/project.queries.ts';   // ❌
import { Permission } from '@platform/authz';               // ✅
import { Permission } from '@platform/authz/domain/structs/permission.struct.ts';           // ❌
```

Enforced by five rules in `.dependency-cruiser.cjs`, all `error`: `feature-api-only`,
`shell-uses-feature-api`, `platform-api-only`, `platform-capability-api-only`,
`module-declaration-is-private`.

What a barrel must **not** export:
- **`<feature>.module.ts`** — it instantiates the feature's repository at import time, so
  re-exporting it pulls that feature's gRPC client into the chunk of anyone who imports the
  barrel. The module list (`shell/modules.ts`) imports it directly by path; that is the only door.
- **A Svelte component.** Rollup cannot drop a component that a barrel re-exports, so every
  module that imports the barrel would pull the component and its UI library into its chunk.
  Export a **loader** instead: `export const loadJobsPage = () => import('./…/Jobs.page.svelte')`.
  The consumer writes `{#await loadJobsPage() then { default: JobsPage }}`.
- **Pages**, as a rule. One exception exists, as a loader (`loadJobsPage`): another module
  composes it behind its own route.

Need something from another feature that its `index.ts` does not export? Add the export **to
that feature**, or ask it for a query that does the job. Do not reach past the barrel — a
"temporary" deep import is how the sixteen modules once became one.

Inside a feature, dependencies point **inward**: `presentation → domain ← infrastructure`.

```
feature/
├── feature.module.ts    → THE module declaration: { id, domain, routes? }
│                          private: only shell/modules.ts imports it
├── index.ts             → public API — the ONLY thing other modules may import (enforced)
├── domain/              → PURE business logic, ZERO external deps (no Svelte, no gRPC, no proto)
│   ├── repository/      → repository INTERFACES + their input types (the data contract)
│   ├── entities/        → one file per thing it manages, with an id ({Name}Entity) + its own types
│   ├── structs/         → a concept no entity owns: a value object, a vocabulary, a reference table
│   └── use-cases/       → OPTIONAL — only when one earns its place (see below)
├── infrastructure/      → concrete implementations of domain abstractions, flat
│   ├── default-feature.repository.ts   → repository impl: calls the gRPC client, maps the result
│   ├── grpc-feature.mapper.ts          → proto ↔ domain mapping (pure, tested)
│   └── __test__/
├── locales/             → i18n (en/, fr/)
└── presentation/        → UI layer, one folder per role
    ├── <feature>.queries.ts        → TanStack Query options factories (plain TS) + key factories
    ├── <feature>.points.ts         → the widget points of the module, when needed
    ├── messages/        → *.messages.ts: the texts of the views (`msg` descriptors)
    ├── presenters/      → *.presenter.ts: domain data → what a view shows (plain TS)
    ├── mappers/         → *.mapper.ts: one representation ↔ another, both ways (plain TS)
    └── ui/              → Svelte only: the components (pages, dialogs, tables), their states,
                           and the code that drives a component (attachments, effects,
                           contexts, registries, columns)
```

**`presentation/` sorts its files by role.** The root holds the queries, the query keys and the
widget points. `ui/` holds Svelte only: the components, their states (`.state.svelte.ts`), and
the code that drives a component (`.attachments.ts`, `.effect.svelte.ts`, `.context.ts`,
`.transition.ts`, a `.registry.ts` that a component reads by key, a `.columns.ts`, a `.ts` of
the types of its props). Every other file goes in the folder of its role:

- **`messages/`** — the texts of the views, as `msg` descriptors.
- **`presenters/`** — a presenter takes data of the domain and gives what a view shows: rows,
  text, icons, CSS classes, positions (`node-list.presenter.ts`: the nodes → the rows and the
  stages of the list). It has no state and no rune, does not touch the DOM, and imports no
  component of the module. It can call `t()`. A rule of the business is not a presenter: it goes
  in `domain/`.
- **`mappers/`** — a mapper converts one representation into another, both ways
  (`pipeline-document.mapper.ts`: the JSON text of the editor ↔ the nodes). A mapper of
  `infrastructure/` converts the protos; a mapper of `presentation/` converts a format of a view.
  A mapper exports functions, not a class with static methods. When the name of a function is
  not clear where it is called, the caller imports the module as a namespace:
  `import * as pipelineDocument from '…/pipeline-document.mapper.ts'`, then
  `pipelineDocument.withName(…)`.

These three folders never import `ui/` (`presentation-logic-knows-no-ui`, in depcruise): `ui/`
uses them, never the reverse. There is no `utils/` folder in a feature: a helper with a
business meaning that several features share goes to `shared/utils/`, a generic one to
`@scylla/ui/utils`.

To place a function of the view, look at what it gives and what it needs, not at what it takes:

1. It gives a type of the domain (a new status, a fact of the business) → `domain/`
   (`advanceTour` in `onboarding-status.struct.ts`).
2. It is plain TypeScript and computes what a view shows or does, from data of the domain or
   from the structures of a view → `presenters/` (`checkbox-tree.presenter.ts`), or `mappers/`
   when it converts both ways.
3. It needs Svelte (a rune, the DOM, a component) → `ui/`, beside its component.
4. It has no business meaning and two features use it → `@scylla/ui`.

Inside `ui/`, Svelte code goes **beside the component that uses it**:

- one component uses it → in that component's folder (`NodesView/nodes-view.state.svelte.ts`);
- several components use it → in the folder of the component that owns the concept, else in the
  nearest folder above all of them (`ui/components/roles-page.state.svelte.ts`).

A view and its states move, change and get deleted together; you do not search the module for
the ViewModel of a page.

### Layer responsibilities

- **Domain** — The repository interface *is* the module's data contract, and presentation calls it
  directly. Repository interfaces know nothing about gRPC/HTTP. No framework imports here, ever.
  **Domain types are sorted by concept, not by kind.** A concept has one file, both kinds are
  proto-independent, and there are **no `*.model.ts` files**.

  **The main rule: a type goes in the file of the concept that it belongs to.** Ask "what is this
  type about?" before you ask "does it have an identity?":
  - **An entity file** (`entities/<name>.entity.ts`) holds a thing that the feature manages and
    that the server designates by an id (`{Name}Entity`: `SecretEntity`, `JobEntity`), and
    **every type that exists only with it**: the types it holds (`JobNodeExecution`), its states
    (`RunnerState`), its inputs (`CreateSecretInput`, `CreateGrantInput`), its projections
    (`GrantableRole`, `UserSummary`), its list and result wrappers (`ProjectList`, `CreatedApp`),
    what the server tells about it (`RunnerStats`, `AppAccess`), and its pure behavior
    (`updateRole`).
  - **A struct file** (`structs/<name>.struct.ts`) holds a concept that stands alone and that no
    entity of the feature owns. A struct is one of three things, and its file name says which:
    a **value object** and its rules (`node-id.struct.ts`: `NodeId`, `nodeIdIssue`), a
    **vocabulary** that several entities or features share (`permission.struct.ts`,
    `job-status.struct.ts`), or a **reference table** and its rules
    (`permission-catalog.struct.ts`). A struct holds the concept and its rules, and nothing that
    tells what a screen shows: that is a presenter.

  The cases that are not clear:
  - **An input** goes in the file of what it creates or changes (`CreateRoleInput` and
    `UpdateRoleInput` in `role.entity.ts`), never in the repository file or a use-case file.
    Name it `Create{X}Input` / `Update{X}Input`, and name the target `id`.
  - **A projection** of an entity (a part of it, for a list or a picker) goes in the file of that
    entity, with no `Entity` suffix: `UserSummary` (a `Pick`), `GrantableRole`.
  - **A snapshot that the server computes** (`EffectivePermissions`) and **a reference to a thing
    of another module** (`Principal`: a kind and an id) are structs, even when they hold an id:
    the feature does not manage them.
  - **A vocabulary that two features share** goes to `shared/domain/structs/` when one of the two
    features cannot import the other (`JobStatus`, read by `jobs` and `apps`).

  Only an entity takes the `Entity` suffix; the other types keep a plain PascalCase name. The
  identity field of an entity is `id` (not `userId`, not `sessionId`). The suffix also separates
  the domain type from the proto type with the bare name; when a struct has the bare name of a
  proto type, the mapper aliases the proto one (`Access as GrpcAccess`). A union of literals is
  preferred to an `enum`, except for a value of the wire that is a number (`Permission`).
  A validation function gives `{X}Issue | null`: `nodeIdIssue`, `pipelineNameIssue`,
  `roleNameIssue`, `secretLabelIssue`.

  Where a rule goes:
  - **A rule on one value** (an id, a name, a status) goes in the struct of that value, as a
    value object: the type and its own rules (`node-id.struct.ts`: `NodeId`, `nodeIdIssue`;
    `onboarding-status.struct.ts`: `advanceTour`). A struct has no other function.
  - **A rule on one entity** goes in its entity file (`withDefinition(node, …)`).
  - **A rule on an entity and the entities it holds** goes in the root entity (the aggregate):
    the pipeline keeps the ids of its nodes unique and their dependencies whole (`addNode`,
    `renameNode` in `pipeline.entity.ts`).
  - **Orchestration of repositories** is a use case, which holds no rule (see below).

  There is no `utils/` folder and no domain service. Behavior is pure functions on plain data,
  not classes with methods: `$state` makes plain objects and arrays reactive, not class
  instances, and the structural sharing of TanStack Query works on JSON data.
- **Infrastructure** — `Default{Entity}Repository` implements the domain interface. It calls the
  gRPC client and maps proto ↔ domain with the functions of `grpc-{entity}.mapper.ts`, imported
  as a namespace (`grpcUser.toDomain`). Its constructor takes the **generated client interface**
  (`I{Service}ServiceClient`), so a test gives it a fake client (`unaryCall` from
  `@test/grpc.ts`) and nothing else needs a hand-written interface. See "Data
  sources are optional" below.
- **Presentation** — `*.queries.ts` wraps the repository (or a use case) in `queryOptions` /
  `mutationOptions`. A component or a ViewModel runs them with `createQuery` / `createMutation`
  from `@scylla/core-sdk`. Components are dumb-ish: they render state. **Server state lives in
  TanStack Query, never in a store.**
- **DI** — `@scylla/core-sdk` provides the mechanism, the core provides the wiring. A feature's
  `*.queries.ts` reads its own repository with
  `getModuleDomain<typeof XModule.domain>('<id>').xRepository`. The core builds the map from the
  `domain` of every module of every extension (module ids are unique across the app) and
  installs it with `setDependencyRegistry`.

### Data sources are optional — a repository talks to its transport

A feature with **one** source has no data source layer: the repository calls the generated
client directly. A data source interface between them would be a second copy of the repository
contract, with every method forwarding — the same indirection as a forwarding use case.

The point of substitution stays where it matters. Presentation, the other features and the tests
see only the repository *interface* in `domain/`. When a feature gets a **second** source (a cache,
a local store, another transport), split it then, inside that feature: add a data source per
source behind the same repository. Nothing outside `infrastructure/` changes.

A source that is not gRPC follows the same rule: `onboarding` injects the browser's own `Storage`
type, not an interface of its own.

### Use cases are optional — most operations don't need one

A use case earns its place **only when it does something a repository method cannot**: orchestrating
several calls, applying a business rule, or combining repositories. A class whose `execute(args)`
just forwards to `repository.method(args)` is a second name for the same operation — delete it and
call the repository.

This is not a loophole in the layering: the repository *interface* is domain, so
`presentation → domain ← infrastructure` and the dependency inversion are untouched. It is still
injected, still substitutable in a test. Only the redundant indirection is gone.

> The codebase once had 65 use cases; 64 were pure forwarding. The ones that exist now are the
> bar: `UpdateRoleUseCase` (read → apply a pure entity function → save), `ResetAppSecretUseCase`
> (list → create → revoke), `SavePipelineUseCase` (apply the rules of the server → create or edit).

### Module map

- `packages/core` — `startCore`, the extension loader, route compilation, the router (written in
  the project, no router library), the shell frame (sidebar, top bar, breadcrumbs, theme,
  language), `App.svelte`.
- `sdks/core-sdk` — `@Extension`, `ScyllaModule`, the navigation (`navigateTo`, `routeParams`),
  DI (`getModuleDomain`) and query (`createQuery`) API that the core installs.
- `packages/ui` — primitives (adapted from shadcn/ui), generic composites, rune states, stores, i18n runtime, theme.
- scylla-base `shell/` — `modules.ts` (the feature list), `ShellModule` (mounts, sidebar
  sections, auth gate, context wrappers, access policy, error policy, shell parts).
- scylla-base `platform/` — `authz` (Permission, `can`, `Can`, `RequirePermission`), `consent`
  (the banner and the cookie settings, hidden while each tracker is exempt), `context`
  (current org/project/pipeline + navigation), `grpc`, `legal` (the legal documents and the
  operator, public), `trackers` (the registry of the cookies and the storage keys),
  `user-state` (the interface state of a person on the server, with `localStorage` as its read
  copy).
- scylla-base `features/` — `apps`, `dashboard`, `extensions`, `integrations`, `jobs`, `legal`, `login`, `marketplace`,
  `membership`, `workspace`, `pipeline`, `project`, `roles`, `secret`, `triggers`, `user`.
- scylla-base `shared/` — shared code with a business meaning. **No feature imports.**

### The `ScyllaModule` contract

Each module declares itself in `<feature>.module.ts` at its root, and the router, sidebar and DI
container are all *derived* from the declarations of every module of every extension — there is
no second list to keep in sync:

```typescript
export const SecretModule = {
  id: 'secret',
  domain: { secretRepository },              // the DI surface
  routes: {
    project: [{                               // the mount: the shell grafts the route there
      path: 'secrets',
      permission: Permission.LIST_SECRETS,    // read by the route guard *and* the sidebar
      breadcrumb: () => ({ label: msg`Secrets` }),
      page: () => import('./presentation/ui/Secret.page.svelte'),
      // nav: { section, title, icon, order } — a sidebar link: it takes this route's URL and permission
      // children: [...]                       — routes below this path
    }],
  },
} satisfies ScyllaModule;
```

Rules that matter:
- `page` is a dynamic import: that is what keeps pages out of the initial chunk. Keep it.
- `permission` is declared **once** and drives both the route guard and the sidebar link. It
  guards that page only: a child route declares its own.
- Breadcrumb/nav labels are `` msg`…` `` descriptors, so the module file stays a `.ts`.
- Route parameters arrive as props of the page: `let { projectId }: { projectId?: string } = $props();`.
- `shell/modules.ts` imports `<feature>.module.ts` — **never** `<feature>/index.ts`, whose
  re-exported UI would drag every page back into the entry chunk.
- The **frame** is declared by modules too, with optional fields: `mounts` (where routes graft),
  `navSections` (the sections a `nav.section` names), `access` (`can`, `ready`, `guard` — at most
  one module), `shell` (sidebar footer, overlays, overlays of each page, nav badge, breadcrumb and link parameters, links
  of data in the second sidebar),
  `onQueryError`, `fallback` (exactly one module). In scylla-base they are all in `ShellModule`.
- A route's `permission` has the type that one extension registers on `Register`
  (scylla-base: `Permission`). The core only passes it to the access policy.

The extension itself stays short:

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

---

## Error Handling — `ScyllaError`

A repository method returns `Promise<T>`. On failure, it rejects with a `ScyllaError`. There is
no Result type: TanStack Query already holds the success or the failure of each call.

- **The transport makes the error.** `@platform/grpc` rejects every failed call with a
  `ScyllaError` that has the gRPC code (`code`) and the decoded server message. A request that
  does not get to the server is `UNAVAILABLE`. A repository only awaits the call.
- **A query or a mutation returns the call:** `queryFn: () => repository().list(id)`. Do not
  catch an error there. The global handler of the shell (`reportQueryError`) shows the one
  error toast of the app, and `retryQueryError` retries only a transient code.
- **A query that fails with no data shows no toast: its place on the page shows the error**
  (`ErrorState`, a widget, a menu). A refresh that fails keeps the data and shows one toast. A read
  with no such place, for example one that a click starts, sets `meta: { toastsLoadError: true }`
  where it is used, or in the shared query options when no place of the app shows the error. The
  order of two places that read one query does not matter: one that asks for the toast is enough.
  A mutation always gets the toast, or shows its own error (`showsOwnError`). A refusal that is
  about a field (a name in use) shows under it, with no toast: `refusedInField` and `fieldErrorsOf`
  (`@shared/presentation/presenters/field-refusal.presenter.ts`), and the dialog stays open.
- **A failed read never becomes a fact.** "No workspace", a first dashboard, an empty list or a
  switch on its default are false when the read failed. Test `loadFailureOf(query)` before the empty
  state and before the default value.
- **To give a code a more precise meaning, catch, re-code and throw**, in the repository (the
  `login` repository makes `UNAUTHENTICATED` into `INVALID_CREDENTIALS`).
- **A response this build cannot use has its own code, raw.** Without the entity it must carry:
  `MALFORMED_RESPONSE`, read with `required(response.agent, 'agent')`
  (`@shared/infrastructure/grpc/wrappers.ts`). With a value this build cannot read, from a newer
  server (a oneof arm, an access mode): `UNSUPPORTED_RESPONSE`. A value the client itself cannot
  send is a bug: a raw `ScyllaError` with no code (`UNKNOWN_ERROR`). All three go to the console as
  errors. An unsupported response asks the user to reload the page, the other two show the generic
  text. Never a plain `Error`: it has no code to branch on.
- **To show a refusal beside a field, not in the toast,** use `refusalOf(call)`: it gives the
  message of a `FAILED_PRECONDITION` and throws any other error.
- **Read an unknown value with `ScyllaError.from(error)`**: a `ScyllaError` stays as it is, an
  error that carries a gRPC code keeps it, anything else is `UNKNOWN_ERROR`.
- `userMessage()` gives the server message only for the codes that the user can act on
  (`INVALID_ARGUMENT`, `FAILED_PRECONDITION`, `ALREADY_EXISTS`, `RESOURCE_EXHAUSTED`,
  `NOT_FOUND`, `INVALID_CREDENTIALS`). For all other codes, it gives a generic text. A
  ``new ScyllaError(t`…`, { code })`` is a message of the app: it shows whatever its code.

```typescript
try {
  await repository().create(input);
} catch (error) {
  if (ScyllaError.from(error).isAlreadyExists()) return null;
  throw error;
}
```

`ScyllaError` is in scylla-base `shared/utils/scylla-error.ts`. Other extensions get it from
`@scylla/base-sdk`.

---

## Shared Patterns (reuse these — don't reinvent)

The components and helpers below are in `@scylla/ui` (entry points `@scylla/ui`,
`@scylla/ui/primitives`, `@scylla/ui/state`, `@scylla/ui/stores`, `@scylla/ui/i18n`,
`@scylla/ui/utils`, `@scylla/ui/structs`, `@scylla/ui/dnd`).

- **Selection**: `createSelection(key)` for the rows, over the single `selectionStore`, keyed by
  feature. No per-feature selection store. A list with a bulk action uses
  `createFeatureSelection(key, () => ids)`, and its getter gives only the rows on the screen: a
  bulk action never takes another id, and the selection ends with the list (another project,
  another page of the list, a filter).
- **Pages**: `PageFrame` is the root of each page (`width="column"` for a page of settings, of one
  entity or of a form, `fill` for a page that fills the view), and `PageHeader` its header: the
  title, then the actions, with the main action last (`PageAction` in `pinned`). The header stays in
  the loading and error states. A form ends with `FormActions`. `page-frame.test.ts` checks it.
- **List headers**: `FeatureHeader` (count, clear/delete selection, new button), a `PageHeader`.
- **Modals**: `ScyllaDialog` for every modal, never `Dialog` + `DialogContent` directly — a
  `{#key}` around `DialogContent` leaves the modal impossible to close.
- **The UI stays still on a click.** Only what the click is about moves, in one motion. A button
  keeps its place and size across states (`StableLabel` for a label that changes, disable rather
  than remove, one button for two states), a part that comes goes in reserved space or over the
  page, a mode changes everything in one frame, a dialog has one size. See
  `packages/ui/AGENTS.md`, "Layout shifts", and test it with `expectNoLayoutShift`
  (`@test/layout.ts`) and in a browser.
- **A box that clips gives room to the focus ring.** A scroller, an `overflow-hidden` box, a pane
  or the window cuts the ring, the border and the shadow of a control at its edge. Give the box
  `-m-1 p-1`: 4 px of room, and the content keeps its place. A browser does not scroll a control
  that is partly in view: `keepFocusInView` of `@scylla/ui`, which the core installs one time,
  brings it whole into view for a navigation key only, 4 px from the edge (a base rule of
  `styles.css`). A scroller with a sticky part or a fade over its content adds a scroll padding of
  its height. See `packages/ui/AGENTS.md`, "A
  box that clips gives room", for the traps and the other cases. `scroll-container.test.ts` and
  `e2e/focus-rings.e2e.ts` check it.
- **Drag and drop**: `@scylla/ui/dnd` for each drag (the pointer, the keyboard, the ghost, the
  zones and the places, the pulse of a drop). The pointer chooses the place, never the center of
  the item. No native drag and no pointer listeners of a feature. See `packages/ui/AGENTS.md`,
  "Drag and drop".
- **Destructive actions** (delete, remove, revoke, disable, deactivate): the destructive variant
  of the menu item, the button or `IconButton`, never a red class; in a menu, at the end after a
  separator; confirmed by `ConfirmOperationAlertDialog`; on a settings page, in a `DangerZone`.
  See `packages/ui/AGENTS.md`, "Destructive actions". A conformance test enforces it.
- **One message for each delete.** The mutation of an item that has a bulk delete shows no success
  toast: `FeatureHeader` shows the count of a bulk delete, with the reason of the refusals
  (`createBulkDelete` of `@shared`, never a mutation of its own), and a row action shows "Project deleted"
  after `mutateAsync` (a callback of `mutate` does not run when the row is off the page).
- **Forms**: declarative `ScyllaForm` from `FormItem[]`; `FormDialog` wraps it in a dialog;
  `createFormState(() => items)` manages values/changes/reset/validation. Both are generic over
  the item ids — type the items `readonly FormItem<'a' | 'b'>[]` and `onSubmit` hands back a typed
  `FormValues` record, so never search the values by id. The submit button of a form is always
  active. On submit, each field with an error shows its message and the focus goes to the first
  one. Use `ScyllaForm`, or `createFieldErrors` with `SubmitButton`. Only a missing right or a
  running call stops the button. No reserved line under a field. `submit-buttons.test.ts` checks it. A field of chips commits its
  text on blur with `afterPress`; `SubmitButton` runs what waits (`endPress`) before the submit,
  and a text that the field refuses must be an error of the form (`GlobChipsInput.onRefuse`).
- **Pagination**: `createPagination(options)` (local page state merged with server
  `totalCount`/`totalPages`).
- **Navigation**: `scyllaNavigate` and `navigateTo` from `@platform/context` inside scylla-base
  (`navigateTo` comes from `@scylla/core-sdk`, which another extension imports). Never import
  the router.
- **Global state**: only `contextStore` (current org/project), `selectionStore` and
  `dialogHoldStore` (the guided tour holds the dialogs open) are app-wide, plus `permissionsStore` in
  `@platform/authz`, `cookieSettings` in `@platform/consent` (the one dialog of the cookie
  settings, which the footer, the user menu and the account page open) and `arrival` in
  `features/login` (the motion after a sign-in: the sign-in page starts it, the overlay of the app
  plays it, the logo of the shell waits for it). Everything else = TanStack Query (server) or
  local `$state`.
- **Cookies and browser storage: no cookie and no storage key without a registry entry.** A
  change that reads or writes a new cookie, a new `localStorage` key or a new `sessionStorage`
  key adds its entry to the tracker registry (`@platform/trackers`) in the same change: owner,
  purpose, lifetime, `exempt`. A tracker that is not exempt also names its `consent` purpose,
  and loads only through `whenGranted(purpose, load)` of `@platform/consent`. The cookie page and
  the consent framework read the registry: one entry that is not exempt shows the banner, the
  cookie settings and their entries. `platform/trackers/__test__/trackers.registry.test.ts` fails
  when the code and the registry are not equal. See `platform/trackers/AGENTS.md`.
- **Content security policy: no script, style, font, image or call from another origin.** The
  server that serves the app (scylla-ce, `scylla-core/src/api/web/policy.rs`) sends a
  `Content-Security-Policy`: the own origin, the inline scripts of `index.html` by their hash,
  inline styles, the API, and the hosts of the avatars of GitHub, GitLab and Gravatar. The
  browser blocks each other origin. A new origin (a font host, a script, a tracker) is a change
  of that policy in the same change, and a tracker also gets its registry entry. The server also
  sends `Referrer-Policy: strict-origin-when-cross-origin`.
- **Batch loads**: use `createQueries` to avoid N+1 (see jobs-per-pipeline).

### Query keys

Always use **factory functions** so queries and invalidations stay in sync:

```typescript
export const JOBS_QUERY_KEY = (pipelineId: string) =>
  ['jobs', 'pipeline', pipelineId, MAX_JOBS_PER_PIPELINE] as const;
// invalidate: queryClient.invalidateQueries({ queryKey: JOBS_QUERY_KEY(id), exact: true });
```

---

## Svelte — Best Practices

Svelte 5, **runes only** (`svelte.config.js` sets `runes: true`). No SvelteKit: the build is a
static SPA that the Rust binary serves. `docs/architecture.md`, "Tech stack", gives the reasons.

### Where the logic goes

| Need | Solution | Where |
|------|----------|-------|
| Simple UI state (a toggle, a dialog, tabs) | `$state` | the `<script>` of the `.svelte` file |
| Page orchestration (queries + filters + pagination) | the state of the view (its ViewModel) | `<view>.state.svelte.ts`, beside the view |
| UI state with one responsibility (a draft, the open panes, a drag, a preference) | a state | `<responsibility>.state.svelte.ts`, beside its users |
| Synchronize with a system outside Svelte (the router, a store, CodeMirror) | an effect | `*.effect.svelte.ts`, beside its user |
| Read an outside API from rune code (a store, Lingui) | an adapter | `*.adapter.svelte.ts` |
| Compute what a view shows or does, in plain TypeScript (rows, text, a chart scale, a graph layout) | a presenter | `presenters/*.presenter.ts` |
| Convert one representation into another, both ways (a text format ↔ the domain) | a mapper | `mappers/*.mapper.ts` |
| DOM measurement, native events, a third-party widget | an attachment (`{@attach}`) | `*.attachments.ts`, beside its user |

**Never put non-trivial logic in a `.svelte` file.**

**Every file of rune code tells its role in its suffix**: `.state`, `.effect`, `.adapter` or
`.attachments`, then `.svelte.ts`. A plain `*.svelte.ts` is not permitted: a file with no role
does not have a known place. A test takes the name of the file it tests
(`node-draft.state.svelte.test.ts`).

- **A state holds UI state for one responsibility.** It is a `create*` factory that returns
  getters and methods, and it can run queries. A component can use several states. A state is
  named after what it holds (`node-draft.state.svelte.ts`, `node-panes.state.svelte.ts`). The
  state that orchestrates a view is named after the view (`user-list.state.svelte.ts`): that is
  the ViewModel of the view. If you cannot name a state with one noun, split it.
- **An effect synchronizes with a system outside Svelte**, for a component that calls it
  (`workspace-sync.effect.svelte.ts`). It installs `$effect`s, and returns nothing or what
  the component must connect.
- **An adapter makes an outside API readable from rune code** (`to-rune.adapter.svelte.ts`).

A state, an effect and an adapter are testable in plain TypeScript, without a component.

### `$effect` is a last resort, not the default tool

An effect exists to synchronize with a system **outside** Svelte (the router, a timer, a
subscription, a CodeMirror or `@xyflow` instance). For everything else there is a better tool:

| Need | ❌ Not an effect | ✅ Instead |
|------|-----------------|-----------|
| Value derived from props/state | `$effect` + assignment | `$derived` / `$derived.by` |
| Server data | `$effect` + gRPC call | `createQuery` on a `*.queries.ts` factory |
| Respond to a user action | effect watching state | The event handler |
| Reset a form when a dialog opens | effect on `open` | `ScyllaDialog`: it rebuilds its content at each opening |
| Refetch after a mutation | effect | `invalidateQueries` in `onSuccess` |
| Touch the DOM | `bind:this` + effect | an attachment (`{@attach fn}`) — the only sanctioned way |

- **No mirror state.** What TanStack Query already holds (`data`, `isPending`, `error`) is never
  copied into `$state` or a store. Same for form state owned by `createFormState`, and for the
  current org/project owned by `contextStore`.
- **A list that arrives later is passed as a getter**, not as an array: `createFeatureSelection`
  takes `() => string[]`. A value read once freezes the helper on the first, usually empty,
  render.
- **Read a store from rune code with `toRune(store)`** (`@scylla/ui/stores`). It
  subscribes only while something reads it.
- When an effect must read state that must not re-run it, read that state with `untrack`.

### Attachments, not actions

Code that touches an element is an **attachment** (`{@attach fn}`, Svelte ≥ 5.29), never a
`use:` action. An attachment is reactive, can sit on a component (the component spreads it onto
its element), and can be conditional (`{@attach enabled && fn}`).

- **Options that change are a getter**: `{@attach renderCodeMirror(() => ({ doc, extensions }))}`.
  Svelte re-runs an attachment when its expression gives a new function, so the expression must
  read nothing that changes. The attachment reads the getter with `untrack` to build itself, and
  in a nested `$effect` to follow the changes — never with an `update()`.
- An attachment with no option is the function itself: `{@attach pagination.measure}`.
- It returns its cleanup function.
- Test it in `$effect.root`: call it inside an `$effect`, drive its options with `$state`, and
  `flushSync()` (`onboarding/presentation/ui/OnboardingTour/tour-tracking.attachments.svelte.test.ts`).

### Data access

- **A component never reaches the domain directly.** Only a `*.queries.ts` or a
  `*.state.svelte.ts` calls `getModuleDomain`.
- One remote operation = one entry in a `*.queries.ts` factory, built on a query-key factory.
- **Import `createQuery` / `createMutation` from `@scylla/core-sdk`**, never from
  `@tanstack/svelte-query` (`no-restricted-imports`).
- Lists go through `DataTable` + `createPagination()`; don't render thousands of unpaginated
  rows. Row keys must be stable business ids, never array indices.
- **`isError` is also true when a refetch fails and `data` is still there.** A page that holds a
  draft shows an error only with no data (`!data` or `isLoadingError`), or a failed refetch on a focus
  removes the form and what the user typed. A query that gives the first value of a draft that
  follows the query, like the editor of a pipeline, sets `refetchOnWindowFocus: false` and
  `refetchOnReconnect: false`.
- **A fetch with no data goes back to `pending`, with `error: null`.** So after "Try again" on a
  query in error with no data, `isError` is false and `isLoading` is true. To keep the error state
  on screen during the retry, read `isRetrying(query)` of `@scylla/core-sdk`: the error branch gets
  `|| retrying`, each loading branch before it gets `&& !retrying`, and `ErrorState` gets
  `{retrying}`. Never `retrying={query.isFetching}` alone. See `sdks/core-sdk/AGENTS.md`.
- **A list, a card or a page keeps its data when a refresh fails: its error shows only with no
  data.** Several lists poll. In `scylla-base`, `isLoadFailed(query)` and
  `loadFailureOf(query, fallback)` of
  `@shared/presentation/presenters/load-failure.presenter.ts` hold this rule and the one of
  `isRetrying`: use them for each error branch, not `isError || retrying`, and give the whole
  result: `<ErrorState {...failure} />`. Where the page names what did not load, use
  `titledLoadFailureOf(query, title)`: the title says it, and the reason of the server is under it.
  `oneFailureOf([…])` makes one error for several reads.
- **With no network, a query with no data waits (`fetchStatus: 'paused'`).** The failure of
  `loadFailureOf` then says that the user is offline, with no retry: the query fetches again by
  itself. A loading branch that reads `isPending` comes after the error branch, or gets
  `&& !failure`. A widget gives `offline={isOffline(query)}` to `WidgetBody`.
- **The text of an error comes from the app.** An `ErrorState` with its own branch takes
  `errorTextOf(query.error)`, never `query.error?.message`: this text is technical, in no language
  of the app (`shell/__test__/error-text.test.ts` fails on it).
- **A page says "does not exist" only when the server says it.** Give `loadFailureOf` its third
  argument, `absent: { message, codes }`: the message shows for these codes only, and any other
  failure shows its reason. The server answers `PERMISSION_DENIED`, not `NOT_FOUND`, for an unknown
  role or fragment: the text for these two is "…, or you cannot read it". The branches of the page
  are the failure, no data (the skeleton: a read that waits for the network has `isLoading`
  false), then the data.

### Component splitting

- **One component = one responsibility.** Past ~150 lines, or as soon as you have to scroll to
  follow the markup, split it.
- Logic moves into a state, a presenter or an attachment; the component keeps rendering only.
- Self-contained or repeated markup becomes a named component, or a `{#snippet}` when it is
  local to one file. A snippet can call itself — use that for recursion, not a component that
  imports itself (`no-circular`).
- A component used by ≥ 2 features moves up to `@scylla/ui` when it has no business meaning
  (and gets exported from its group barrel), else to scylla-base `shared/presentation/ui/`.
- `tsc` sees only the default export of a `.svelte` file. Anything a `.ts` file imports — a
  `cva` config, a type — lives in a `.ts` file beside the component.

### Component folders

A component gets a PascalCase folder named after it (`OnboardingTour/OnboardingTour.svelte`)
as soon as it has more than its `.svelte` file:

- a test or a fixture (see "Testing");
- a Svelte file that only it uses: a `.ts` of types or variants (`DataTable/data-table.ts`), its
  columns (`PipelineTable/pipeline-table.columns.ts`), a state or an attachment;
- a **private sub-component**: a component that only it renders (`OnboardingTour/TourSpot.svelte`,
  `AddMemberDialog/AddMemberForm.svelte`). A sub-component stays a plain file inside the folder;
  it gets a folder of its own only when it has a test.

A lone `.svelte` file with nothing beside it stays a plain file. A file that two components use
stays in the directory above them (`scripting/node-panes.state.svelte.ts`). A group of related components
that is not one component's internals stays a kebab-case group folder (`jobs-table/`,
`role-detail/`). A state or an attachment that a component uses is one of
these files: it goes in the component's folder, and gives the component a folder. Shared by
several components, it goes where the root of a feature's tree says (see the feature layout).
The permission conformance test reads every `*.state.svelte.ts` under `presentation/`, wherever
it is.

`packages/ui/src/primitives/` follows the shadcn layout instead: one kebab-case folder per
primitive (`card/card.svelte`, `card/card-title.svelte`, …), with its variants and its messages,
behind the one `primitives/index.ts`.

### Minimalism (applies inside the layers, not against them)

The package and layer structure is mandatory; everything else must earn its place. Before adding a file, an abstraction, a store, or a dependency, ask: **what breaks if I don't?** If the answer is "nothing yet", don't.

- No speculative abstraction. Factor at the 2nd or 3rd real usage, never "just in case". A helper used once stays inline.
- Derive rather than store — an extra piece of state is an extra thing to keep in sync.
- Dead code is deleted, not commented out "for later" — git keeps the history.
- A new dependency must justify itself; 20 lines of local code is often the better trade.

---

## Naming Conventions (enforced)

**Files/folders: kebab-case. Svelte component files: PascalCase.**

| Thing | Pattern | Example |
|-------|---------|---------|
| Page component file | `*.page.svelte` | `UserAdmin.page.svelte` |
| Svelte component | `PascalCase.svelte` | `SecretList.svelte` |
| State (runes): a ViewModel, or UI state with one responsibility | `<view>.state.svelte.ts` / `<responsibility>.state.svelte.ts` → `create{Name}` or a `{View}State` class | `roles-page.state.svelte.ts`, `node-draft.state.svelte.ts` / `createNodeDraft` |
| Effect (runes): a synchronization with a system outside Svelte | `*.effect.svelte.ts` → a verb | `workspace-sync.effect.svelte.ts` / `syncWorkspace` |
| Adapter (runes): an outside API read from rune code | `*.adapter.svelte.ts` | `to-rune.adapter.svelte.ts` / `toRune` |
| Query / mutation options | `<feature>.queries.ts` → `{feature}Queries`, `{feature}Mutations` | `user.queries.ts` / `userQueries` |
| Messages (i18n) | `presentation/messages/*.messages.ts` → `{name}Messages` | `secret.messages.ts` / `secretMessages` |
| Attachment | `*.attachments.ts` (`.svelte.ts` when it uses runes), named by a verb | `code-mirror.attachments.svelte.ts` / `renderCodeMirror` |
| Presenter (plain TypeScript: what a view shows or does) | `presentation/presenters/*.presenter.ts` | `node-list.presenter.ts` / `nodeRows` |
| Mapper of a view format (both ways) | `presentation/mappers/*.mapper.ts` | `pipeline-document.mapper.ts` / `parseScript` |
| Registry (a table a component reads by key: views, icons, the steps of a tour), in `ui/` | `*.registry.ts` | `node-appearances.registry.ts` / `NODE_APPEARANCE_VIEWS` |
| Svelte transition, in `ui/` | `*.transition.ts` | `welcome.transition.ts` / `welcomeIn` |
| Columns of a table, in `ui/` | `*.columns.ts` | `pipeline-table.columns.ts` / `pipelineColumns` |
| Test fixture (a component a test renders) | `*.fixture.svelte` | `DataTable.fixture.svelte` |
| Use case (only when it orchestrates) | `*.use-case.ts` → `{Verb}{Entity}UseCase` | `update-role.use-case.ts` / `UpdateRoleUseCase` |
| Repository interface | `*.repository.ts` (domain) → `{Entity}Repository` | `user.repository.ts` / `UserRepository` |
| Repository impl | `default-*.repository.ts` (infra) → `Default{Entity}Repository` | `default-user.repository.ts` / `DefaultUserRepository` |
| Data source (only with ≥ 2 sources) | `*.data-source.ts` → `{Source}{Entity}DataSource` | `local-job.data-source.ts` / `LocalJobDataSource` |
| Mapper of the protos | `grpc-*.mapper.ts` → functions, imported as a namespace | `grpc-user.mapper.ts` / `import * as grpcUser` |
| Domain entity (+ the types that exist only with it: inputs, projections, states) | `*.entity.ts` → `{Name}Entity` | `app.entity.ts` / `AppEntity`, `CreatedApp` |
| Struct (a concept no entity owns: value object, shared vocabulary, reference table) | `*.struct.ts` (plain name, no suffix) | `permission.struct.ts` / `Permission`, `pagination.struct.ts` / `PaginationInfo` |
| Widget points | `<feature>.points.ts` → `{feature}Points` | `login.points.ts` / `loginPoints` |
| Widget injection | `*.widget-injection.ts` → `{Intention}WidgetInjection` | `email-login.widget-injection.ts` / `EmailLoginWidgetInjection` |
| Store (framework-free, `createStore`) | `*.store.ts` → `{name}Store` | `context.store.ts` / `contextStore` |
| Extension declaration (at extension root) | `*.extension.ts` → an `@Extension` class `{Name}Extension` | `scylla-base.extension.ts` / `ScyllaBaseExtension` |
| Module declaration (at module root) | `*.module.ts` → `{Feature}Module` | `user.module.ts` / `UserModule` |
| Module public API | `index.ts` | `features/membership/index.ts` |
| Guard / Wrapper | `*.guard.svelte` / `*.wrapper.svelte` | `Auth.guard.svelte` |

Code identifiers: Interfaces/Types/Classes/Components/Enums **PascalCase** (no `I` prefix); factories of rune state **camelCase `create*`**; true constants **UPPER_SNAKE_CASE** (`DEFAULT_PAGE_SIZE`); query-key factories **UPPER_SNAKE_CASE**; props type = `Props` inside the component. There are no `use*` hooks.

### `interface` vs `type`

- **`interface`** for object shapes that are extended or implemented: component props (`interface Props`), repository contracts. This is the codebase majority — follow it.
- **`type`** for everything a shape can't express: unions, literal unions, mapped/utility types, function types, aliases (`type PermissionScope = 'org' | 'project'`).
- Type-only imports must use `import type` (`@typescript-eslint/consistent-type-imports` is an error, and `verbatimModuleSyntax` requires it).
- Colocate a type with the file that uses it; a dedicated file is only justified for shared or bulky types — and in `domain/` a type goes in the file of its concept, per the rules above.

---

## Testing (Vitest)

Where a test goes:

- **A tested Svelte component has its own folder**, with its test and its fixtures:
  `PipelineScripting/PipelineScripting.svelte`, `PipelineScripting/PipelineScripting.test.ts`, `PipelineScripting/PipelineScripting.fixture.svelte`.
  A page drops `.page` from the folder name: `Login/Login.page.svelte`. This keeps a component
  and what describes it in one place. The Storybook stories of `@scylla/ui` are the exception:
  they are in `catalog/`, out of the gates (`catalog/README.md` gives the reasons). See
  "Component folders" for the other reasons a component gets a folder.
- **The test of a file in a component folder goes in that folder too**, without `__test__/`:
  `DataTable/data-table.ts` → `DataTable/data-table.test.ts`.
- **Every other test goes in the `__test__/` folder of the directory it covers**:
  `presentation/ui/components/role-detail/grant-creator.state.svelte.ts` → `presentation/ui/components/role-detail/__test__/grant-creator.state.svelte.test.ts`.
  Fixtures used by several components' tests go there too.
- `primitives/`: one kebab-case folder per primitive, and its tests go in that folder.

The harness is eight files in `test/` at the repository root (alias `@test/*`), and it is the only
shared test code of the workspace:

| | |
|---|---|
| `test/setup.ts` | Runs before every file. Activates an empty `en` catalog, and stubs the browser APIs jsdom lacks (`ResizeObserver`, `Element.animate` and `getAnimations`, pointer capture, `scrollIntoView`, `scrollTo`, `matchMedia`, the canvas `getContext`). **Never re-stub these per file.** |
| `test/render.ts` | `render`, `withRegistry` (stub DI registry), `withQueryClient` (fresh cache, `retry: false`), `focusSettled`, `textSnippet`, `findFloating` / `findTooltip`, `getByHint` (a `data-hint`), `openContextMenu`. |
| `test/navigator.ts` | `installTestNavigator` — a fake navigator, for a test that navigates. |
| `test/queries.ts` | `runQueryFn`, `runMutationFn`, `runOnSuccess`, `stubQuery`, `fakePollTimers`. |
| `test/i18n.ts` | `withLocale(locale, messages)` — for the handful of tests that assert on a real translation. |
| `test/grpc.ts` | `unaryCall`, `failedCall` — the calls a fake `I…ServiceClient` returns, to test a repository. |
| `test/layout.ts` | `expectNoLayoutShift(action, elements, { within, align, checkContent })` — fails when a click moves a part that it is not about. See `packages/ui/AGENTS.md`, "Layout shifts". `sizeListSkeletons(width)` gives the list skeletons a width, `skeletonCardHeights()` reads their cards, and `entersWith(node)` tells if the list around a node fades in. |
| `test/table.ts` | `expectLeftColumns()` — each header and each cell of the table on the page starts at the left, the row actions apart. |

### The rules that bite here

- **A component is rendered with `render` from `@testing-library/svelte`.** There are no
  providers: install what the component reads (`withRegistry`, `withQueryClient`,
  `installTestNavigator`) and restore it in `afterEach` — it is module state.
- **A ViewModel is tested without a component**, in `$effect.root` + `flushSync`. A
  `*.queries.ts` factory is tested with `runQueryFn` / `runMutationFn`.
- A component with parts or a generic type is driven from a `*.fixture.svelte`.
- **A pure test opts out of jsdom** with `// @vitest-environment node` on the first line.
  Mappers, `domain/`, presenters that do not call `t()` — anything that never touches the DOM
  or a rune (`t()` reads the locale from a rune). A test that imports
  `@scylla/core-sdk` (it holds `Redirect.svelte`) or the router needs jsdom.
- **Query by role and accessible name**, not by CSS class. An icon-only control that can't be
  found by name is a missing `sr-only` label in the *component*, not a reason to reach for
  `querySelector`. App-owned attributes (`data-slot`, `data-variant`) are fair game; a third
  party's class names are not.
- **Inject a fake repository through the DI registry** (`withRegistry`). Don't mock the query
  under test; mock the boundary beneath it.
- **Don't mock `can`/`permissionsStore` away.** Drive the real store with
  `permissionsStore.setState(...)`, so the authorization chain is actually exercised. The one
  exception is `@scylla/core`, which never sees a real permission: its tests use opaque ones
  (`routing/__test__/test-permission.fixture.ts`) and a fake guard.
- **Name a test after the rule it pins**, not the action it performs: "still redirects for an
  empty-string token" beats "test token". The suite output is the spec.
- **No snapshots.** None exist; keep it that way.
- **Do not wait for real time.** A `findBy*` or a `waitFor` stops after 1 s. Under load, a cold
  `import()` can take more time: a test of a component that loads a part with `import()` loads
  that part in `beforeAll`. A test of a poll (`refetchInterval`) calls `fakePollTimers()` and moves
  the poll with `vi.advanceTimersByTimeAsync`.

### Permission conformance — the one test that enumerates

`apps/web/src/__test__/module-permissions.test.ts` holds the whole app to one rule, derived from
the compiled routes of every extension (`compileRoutes(loadExtensions(extensions).router)`)
rather than from a hand-written list:

1. every page behind the sign-in (in the shell, or in a mount with a layout) declares its own
   `permission`: there is no inheritance from a parent route.

A sidebar entry needs no rule: `nav` is part of its route and takes the route's permission.

**A new page is checked the day its module joins an extension**, with no test to remember to
write. That is the point: a per-component test pins a gate that exists, this one fails for a
gate that doesn't. If a page genuinely needs no permission, add it to `UNGATED_PAGES` **with the
reason** — a ratchet, like the coverage thresholds, and a stale entry fails the suite too.

scylla-base's `shell/__test__/feature-permissions.test.ts` applies the same idea one level down, by reading source because
the gating of a *button* is declared nowhere a type can see it:

2. a feature that declares a mutation must mention a `Permission` somewhere under its
   `presentation/ui/` or in one of its ViewModels (`*.state.svelte.ts` under `presentation/`);
3. a query another feature imports through the barrel must check for itself — crossing a
   barrel means running outside the owner's route guard, on the *consumer's* permission.
   `jobsByPipelinesQueries` is the model: `enabled: ready && can(...)`.

All three rules answer **completeness, not correctness**: they cannot tell you the permission on
a button is the wrong one. That stays the job of the per-component tests. `UNGATED_FEATURES` and
`UNCHECKED_SHARED_QUERIES` are ratchets seeded with today's state; `SEEDED DEBT` and `TRIAGE`
entries are open questions, not decisions.

### Coverage

`pnpm coverage` enforces the thresholds in `vite.config.ts`. CI runs it after a merge into `main`,
not on a PR, so a drop goes red there. They are a **ratchet**: raise them when a batch of tests lands, never lower them to
turn a red run green. Generated proto code, compiled catalogs, `primitives/` (styling wrappers on bits-ui), barrels and
`*.module.ts` are excluded — covering a re-export measures nothing.

---

## i18n (Lingui)

- **`lingui extract` does not read `.svelte` files.** Declare every message of a component with
  `` msg`…` `` in a `*.messages.ts` of `presentation/messages/` (in a package without a
  `presentation/`, such as `@scylla/ui` or `@scylla/core`: beside the component), and render it with `t()` from
  `@scylla/ui/i18n` (reactive to a locale switch). A message
  written in a `.svelte` file disappears from the catalogs, and no gate fails.
- A message with a placeholder is a function: `` newEntity: (label: string) => msg`New ${label}` ``.
  **When you port a message, keep its placeholder names**: they are part of the msgid.
- The `msg`, `t` and `plural` macros of `@lingui/core/macro` compile in `.ts` files only, through
  Babel (`babelTransforms` in `tooling/vite.ts`).
- Catalogs live in `locales/{en,fr}/messages.po` per module. `lingui.config.js` finds them: each
  `locales/` folder under a package's `src/` is one catalog (`tooling/lingui.js`). Run `pnpm extract` after adding strings, `pnpm compile` to build catalogs. Don't edit `messages.ts` by hand.
- At runtime, each package registers its catalogs with `registerCatalogs` (`@scylla/ui/i18n`):
  `@scylla/ui` its own, the core its own, and each extension through
  `@Extension({ catalogs: import.meta.glob(...) })`.
- **Catalogs are per-module, but the runtime merges them into one flat map** keyed by a hash of
  message + context, last one loaded winning. So two modules translating the same source string
  differently overwrite each other *app-wide* — and an untranslated twin renders as English while
  every catalog still looks complete. `pnpm i18n:collisions` is the CI gate; keep it at zero.
- When the same English word needs two French forms, **give one a `context`** rather than living
  with the collision — it is part of the hash, so it separates them cleanly:
  `` msg({ context: 'date-prefix', message: 'Created' }) `` → "Créé le" vs. the bare column header "Créé";
  `msg({ context: 'feminine', message: 'Unknown' })` → "Inconnue" vs. "Inconnu".
  When the two uses genuinely mean the same thing, unify the wording instead.
- **The voice of a text**: say "you", and use contractions ("can't", "isn't"). A sentence says what
  the person can do next. For a list that does not load, "We couldn't load the members" is enough:
  no "The server did not…". As a title over the reason, it has no final period. No "at once",
  "any more" or "goes away": write "immediately", "no longer", "will be deleted". A running action
  and a placeholder end with "…", never with three dots (`french-catalogs.test.ts` checks it).
- French copy uses **straight apostrophes** (`'`), never `’` — the two are different characters and
  produce two different messages for the same string.
- `i18n:collisions` compares catalogs; it cannot tell you a French plural or interpolation
  actually renders. That is what the `*.fr.test.ts` files do, via `withLocale` — a handful of
  them, on the messages with plural arms and placeholders. Add one when you add a message whose
  French form is structurally different from the English (`_0` arms, gendered agreement).

---

## Conventions & tooling

- Packages are imported by name (`@scylla/ui`, `@scylla/core-sdk`, …), through their `exports`.
  Inside scylla-base: `@base/*` → `extensions/scylla-base/src/*`, `@platform/*`, `@shared/*`.
  The test harness: `@test/*`. Inside `@scylla/ui`, `@scylla/core` and the SDKs: relative
  imports.
- Inside scylla-base, a relative import goes up one level at most (`./x`, `../x`). Above that,
  use the alias: `@platform/` for `platform/`, `@shared/` for `shared/`, `@base/` for the rest
  (`@base/features/apps/domain/structs/runner-install.struct.ts`, not `../../../../domain/…`).
- Prettier: semicolons, single quotes (incl. JSX), 2-space tabs, trailing commas (all), printWidth 100, `arrowParens: avoid`. Match this style; don't reformat unrelated code.
- Routing: written in the project, in `@scylla/core` (no router library); the declaration
  types are in `@scylla/core-sdk`. The mounts of scylla-base are in `ShellModule`
  (`shell/shell.module.ts`); the routes of the `app` mount and below are wrapped by `AppLayout`
  (`AuthGuard` + `WorkspaceGate`) and the core's shell frame.
- `@Extension` is a standard decorator (no `experimentalDecorators`). Oxc, the transformer of
  Vite, does not lower it: the Babel pass of `tooling/vite.ts` (`babelTransforms`) does, for the
  dev server, the build and the tests.
- Backend comms: gRPC-Web via protobuf-ts through `CoreGrpcTransport`.
- Comments: **few, short, and only where the code cannot speak for itself.**
  - Write one when the logic is hard to follow, or when the role of a function, component or
    prop is not clear from its name. One or two lines is the norm, but longer block comments are fully acceptable only when documenting really complex algorithms or multi-step execution flows.
  - Do not write one that repeats the name (`/** The user id. */ userId`), narrates the code,
    or tells history: no mention of React, of the migration, of a "phase" or of what the code
    used to be. Git keeps the history.
  - A reason that needs more room goes in the module's `AGENTS.md`, not inline.
  - Team-visible text (PR bodies, issues, `AGENTS.md`, comments) is written in ASD-STE100.
- Commits and PRs show only the human who made them, so that the GitHub contributors list
  shows the people who contribute. An AI agent never adds itself: no `Co-Authored-By` trailer
  that names an agent, no "Generated with …" line in a PR body. This rule overrides the default
  attribution of the agent. The CI enforces it (`scripts/check-commit-authors.mjs`). See
  [CONTRIBUTING.md](CONTRIBUTING.md#ai-tools).
- Lint rules worth knowing (see `eslint.config.js`): `no-floating-promises` and `no-misused-promises` are errors — never fire-and-forget a promise; unused bindings must be prefixed `_` to be tolerated. The `no-unsafe-*` rules are off only because of the generated proto layer — that is not a licence to spread `any`. `no-restricted-imports` forbids `@tanstack/svelte-query` (use `@scylla/core-sdk`) and the icon `trash` (use `trash-2`).

### Stack
Svelte 5 (runes) · TypeScript 7 (`tsc`) + 6 (tool API) · TanStack Query 5 (`@tanstack/svelte-query`) · TanStack Table 9 · Lingui 6 · gRPC-Web (protobuf-ts) · bits-ui (primitives adapted from shadcn/ui) · lucide (`@lucide/svelte`) · svelte-sonner · `@xyflow/svelte` · CodeMirror 6 · Tailwind CSS 4 · Vite 8 · Vitest + Testing Library · Storybook 10 (the catalog of `@scylla/ui` only).

---

## Host repos: an extension outside this repo

A private extension (e.g. the SaaS build) lives in its own repo, which mounts this one as a git
submodule at `scylla/` and is the root of the pnpm workspace: `scylla/packages/*`,
`scylla/sdks/*` and `scylla/extensions/*` are members, `scylla/apps/web` is not — the host has
its own app. The host never writes inside `scylla/`.

Because of that, the tooling of this repo must work from another root. Keep it so:

- The configs are factories in `tooling/` (`defineScyllaConfig`, `scyllaEslintConfig`,
  `scyllaCatalogs`) and `tsconfig.base.json`. The root configs here only call them. A host calls
  the same ones.
- Nothing lists the extensions or the catalogs by hand: `gen-proto` reads `scylla.protos` from
  each extension's `package.json`, `lingui.config.js` finds the `locales/` folders.
- A script or a config that matches paths accepts the mount prefix. `.dependency-cruiser.cjs`
  and `scripts/*.mjs` compute it from their own location (`scylla/` in a host, empty here).
- `scripts/check-host-deps.mjs` is for the host: it compares its versions and its lockfile with
  this repo's.

---

## Adding a feature (checklist)

1. Create `extensions/scylla-base/src/features/<feature>/` with `domain/ infrastructure/ locales/ presentation/`.
2. Domain: repository interface, one `entities/*.entity.ts` per entity (with its own types: its
   inputs, its projections, its states) and a `structs/*.struct.ts` only for a concept that no
   entity owns.
   **Add a use case only if it orchestrates** — see "Use cases are optional".
3. Infrastructure, flat: `default-<feature>.repository.ts` (takes the generated
   `I{Service}ServiceClient`) and `grpc-<feature>.mapper.ts`. **No data source** while there is
   one source — see "Data sources are optional".
4. `<feature>.module.ts` at the module root: `{ id, domain, routes? } satisfies ScyllaModule`,
   which builds the repository on the generated client:
   `new DefaultXRepository(new XServiceClient(grpcTransport.getTransport()))` (`grpcTransport`
   from `@platform/grpc`). Each route loads its page with
   `page: () => import('./presentation/ui/X.page.svelte')`. Register the module in
   `shell/modules.ts`.
5. `presentation/<feature>.queries.ts`: query-key factories, `queryOptions` / `mutationOptions`
   factories. The repository comes from
   `getModuleDomain<typeof XModule.domain>('<id>')` — in this file only.
6. Presentation: follow "Where the logic goes" — a `*.state.svelte.ts` ViewModel for a page that
   orchestrates and attachments for DOM work, beside the component that uses them; presenters
   and mappers in their folders of `presentation/`. Components import shared
   UI from `@scylla/ui` and primitives from `@scylla/ui/primitives`. Read
   `packages/ui/AGENTS.md` first.
7. Every message in a `*.messages.ts` of `presentation/messages/` (`msg`), rendered with `t()`. Add
   `locales/{en,fr}/`: `lingui.config.js` finds the new catalog itself.
8. `index.ts`: export only what other modules may use — never the `*.module.ts`, never a
   component (export a loader), and a page only when another module composes it behind its own
   route. Every feature has one, even when nothing consumes it yet.
9. Reuse before adding: check `@scylla/ui`, `shared/` and the Shared Patterns section first.
   If other extensions may use it, it is exported by the feature's `index.ts` — and so by
   `@scylla/base-sdk` (add an `export *` line there for a new feature).
10. `AGENTS.md` + `README.md` at the module root, and a row in the root `README.md`'s module
    table. Follow the shape of a neighbouring module's pair: `AGENTS.md` = public API, data
    contract, file map, routes/nav, the rules that bite there; `README.md` = what it is for and
    why it is built that way.
11. Tests in the component's folder or in `__test__/` (`*.test.ts`) — see "Testing" above. Run `pnpm coverage`:
    the thresholds are the gate that sees a module arrive without tests.
12. `pnpm typecheck && pnpm test && pnpm lint && pnpm depcruise && pnpm depcruise:cycles &&
    pnpm i18n:collisions` all clean.

---

## Adding an extension (checklist)

1. `extensions/<name>/` with a `package.json` (`"name": "@scylla/<name>"`, `exports: { ".": "./src/index.ts" }`,
   `dependencies` on `@scylla/core-sdk`, `@scylla/ui` and the SDKs it uses — `workspace:*`).
2. Its modules, each a `*.module.ts` like a feature's: `domain`, `routes`, `nav` on the routes.
   Graft pages on the mounts of another extension (`workspace`, `project` of scylla-base),
   or declare new `mounts` / `navSections` in one module of your own.
3. `src/<name>.extension.ts`: an
   `@Extension({ id, name, version, dependencies, modules, widgetInjections?, catalogs })` class,
   and `src/index.ts` that exports it — and nothing else.
4. Use scylla-base through `@scylla/base-sdk` only: `Permission`, `can`, `contextStore`,
   `grpcTransport`, `ScyllaError`, the feature queries. Need more? Export it from the owning
   feature's `index.ts`.
5. Changing another extension's UI (a text, a zone, a value it exposes) instead of adding your
   own page? That is a **widget injection**, not a module: a `*.widget-injection.ts`, listed in
   `widgetInjections` on `@Extension` with the shorthand property
   (`{ EmailLoginWidgetInjection }`: an array of changes, named `<extension id>/<key>`, the key
   being the constant's name), never in `modules`. Full mechanism in
   `sdks/core-sdk/AGENTS.md`. One injection per intention (what the user sees change), grouping
   components, texts and patches that must exist or not exist together. It lives beside the
   feature it serves (`features/<feature>/widget-injections/`) when it serves one, else in a
   top-level `widget-injections/`. Declare the owner extension in `dependencies` — the loader
   rejects a change to a point whose owner is not a loaded dependency.
6. Add the class to `apps/web/src/extensions.ts` and the package to `apps/web/package.json`.
7. Catalogs: nothing to declare. `lingui.config.js` finds each `locales/` folder (a feature with
   widget injections of its own has one catalog — its folder already covers
   `widget-injections/` under it). Tailwind already scans `extensions/` (`@source` in
   `@scylla/ui/styles.css`).
8. Calls the backend directly? Declare the proto packages this extension uses in its
   `package.json`: `"scylla": { "protos": ["scylla/registration/v1"] }` (and `protoRoot`,
   relative to the extension, when the protos are not in `protos/`).
   `scripts/gen-proto.mjs` finds it. Never deep-import another extension's `src/generated/`. A
   proto package two extensions both need (e.g. `common`) is generated once per extension on
   purpose: each copy stays private to its own extension.
9. Other extensions will use part of it? Give it an SDK in `sdks/<name>-sdk`, a facade that
   re-exports its barrels, and add the pair of rules to `.dependency-cruiser.cjs`
   (`sdk-is-the-door` names scylla-base today).
10. `AGENTS.md` + `README.md` at its root, a row in the root `README.md`.
11. All six gates clean.
