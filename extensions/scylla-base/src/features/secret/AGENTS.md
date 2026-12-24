# `features/secret` — agent guide

Project-scoped secrets, injected into pipeline runs.

**Layer** `features/` · **id** `secret` · **DI key** `secretRepository`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts`.
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

Reads and writes are declared as options objects in `presentation/*.queries.ts`, which a
component or another feature runs with `createQuery`.

## Public API — `index.ts`

```typescript
type SecretEntity, CreateSecretInput, UpdateSecretInput, CreateSecretValues, UpdateSecretValues
type WorkspaceSecret                  ← a secret of the workspace search, with the name of its project
secretQueries, secretMutations, SECRETS_QUERY_KEY
```

`pipeline`'s step dialog consumes `secretQueries.byProject` to offer secret names; it runs it
with `createQuery`, on the same cache entry this module's pages use.

Never add: `secret.module.ts`, pages.

## Data contract

`SecretRepository` — `domain/repository/secret.repository.ts`:

| Method | Returns |
|---|---|
| `listByProjectId(projectId)` | `SecretEntity[]` — **metadata only, no values** |
| `searchWorkspace(search, signal?)` | `WorkspaceSecret[]` — one page of `ListWorkspaceSecrets`: the secrets of the projects that the reader can read, newest first, whose name or project holds the text. Names only. `secretQueries.search`, for the command bar |
| `create(CreateSecretInput)` | `SecretEntity` |
| `update(UpdateSecretInput)` | `SecretEntity` — sends only the fields it gets |
| `listPipelinesUsing(projectId, secretName)` | `SecretUsage` — the first page of the pipelines that use the secret, and the total |
| `deleteById(secretId)` | `void` |

`CreateSecretInput` and `UpdateSecretInput` live in `domain/entities/secret.entity.ts`. The repository
is reached from `presentation/secret.queries.ts` and nowhere else — never from a component.

No method returns a stored value. That is a backend constraint — do not add a query pretending
otherwise.

`listPipelinesUsing` calls `PipelineService.ListProjectPipelines` with `secret_ref` from this
module's repository. It does not go through the `pipeline` barrel: `pipeline` imports this
module (the secret picker), so the reverse import is a module cycle.

## Layout

```
secret.module.ts                     route + DI wiring (private; registry only)
index.ts                             public API
domain/
  entities/secret.entity.ts          SecretEntity, CreateSecretInput, UpdateSecretInput
  structs/secret-usage.struct.ts     SecretUsage
  repository/secret.repository.ts
infrastructure/
  default-secret.repository.ts       SecretServiceClient → SecretEntity
  grpc-secret.mapper.ts
presentation/
  secret.commands.ts                 "Create secret...", for the search bar
  secret.queries.ts                  the reads and the writes, as options objects
  ui/Secret.page.svelte, CreateSecretDialog.svelte
  ui/EditSecretDialog/               EditSecretDialog (the form), ReplaceSecretValueDialog
                                     (the warning before a new value)
  messages/secret.messages.ts              every string the screen shows
  messages/edit-secret.messages.ts         the strings of the edit dialogs
  ui/components/                     SecretHeader, SecretList (+ secret-list.columns.ts),
                                     SecretHealthOverview, SecretPagination
  ui/components/index.ts             local barrel — internal, not the module's public API
  presenters/secret-form.presenter.ts   the items of the form
```

## Routes & nav

| Mount | Path | Permission | Component |
|---|---|---|---|
| `project` | `secrets` | `LIST_SECRETS` | `SecretPage` |

The link is in the sidebar of a project. Its "+" opens `secrets?add`, with `CREATE_SECRET`: the page
reads it with `onOpenRequest` and opens the create dialog.

## Rules that bite here

- **The edit form never shows the current value.** Its value field starts empty, and an empty
  field keeps the value: the UI cannot send an empty value. A new value opens
  `ReplaceSecretValueDialog` first, in the destructive style; a description change alone does
  not. "Cancel" of this warning goes back to the form with the typed value. `EditSecretDialog` keeps
  that value while it is open only: it forgets it when the form closes and after a success. After
  "Cancel", the form is `dismissible="button"`: `ScyllaDialog` protects only the text typed in the
  same opening. The edit action and the warning list need their own permissions: `UPDATE_SECRET` on the
  project for the row action, `LIST_PIPELINES_BY_PROJECT` for the list in the warning. Without
  that permission, or when the list does not load, the warning says so in one line: the user
  must not read a missing list as "no pipeline".
- **A list that does not load shows `ErrorState` with a retry**, never "No secret yet": the user
  must not read a failure as an empty project. The header then has no count and no "Select all".
  A refresh that fails keeps the list.
- **Never render a secret value.** `listByProjectId` returns metadata (name, scope, timestamps)
  and the backend does not return values at all. If something looks like a value, it isn't —
  check the mapper before displaying it.
- The plaintext exists only in the create and the edit forms, on its way out. Do not put it in a
  store, a query cache, a toast, a log or an error message.
- `presenters/secret-form.presenter.ts` is camelCase, predating the kebab-case convention. Do not rename
  opportunistically — that moves Lingui message ownership and needs
  `node scripts/restore-translations.mjs`. New files use kebab-case.
- Deletion is destructive and will break running pipelines that depend on the secret. Confirm
  through `ConfirmOperationAlertDialog` (`@shared`).
- **`SecretHealthOverview` and `SecretPagination` are not mounted by any page** — the page
  renders the header and the list only. They were ported as they stood; the figures in the
  first are placeholders, and the second lost the bold on its three numbers, because `<Trans>`
  could wrap them in elements and a `t()` string cannot.
- The actions of a row are Edit (`UPDATE_SECRET`) and a menu with Delete (`DELETE_SECRET`), on
  `RowActions`. With no `DELETE_SECRET`, the place of the menu stays empty: Edit does not move.
- A column's `cell` is a Svelte snippet, so it lives in `SecretList.svelte`; `secret-list.columns.ts`
  keeps the part that is data — `accessorKey`, `header`, `size`, `meta.align`.

## Before done

`pnpm typecheck && pnpm lint && pnpm depcruise && pnpm depcruise:cycles && pnpm i18n:collisions`
— all clean.
New strings: `pnpm extract && pnpm compile`.
