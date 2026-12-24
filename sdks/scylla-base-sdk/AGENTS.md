# `@scylla/base-sdk` — agent guide

The public API of `scylla-base` for the other extensions: `Permission` and `can`, the context
store and `scyllaNavigate`, the gRPC transport, the tracker registry and the consent
(`whenGranted`), `ScyllaError`, and the
exports of the 15 feature barrels (query factories, entity types, page loaders).

**Package** `sdks/scylla-base-sdk` · entry `@scylla/base-sdk`

## Import rules

- **The only door into scylla-base** (`sdk-is-the-door`, error). An extension imports
  `@scylla/base-sdk`, never `@scylla/base`.
- It is a facade: `src/index.ts` re-exports `@scylla/base/features/*`, `@scylla/base/platform/*`,
  `@scylla/base/scylla-error` and `@scylla/base/account-validation` (the account checks of a
  form: `checkEmail`, `checkNewPassword`, `checkPasswordConfirmation`, `checkUsername`,
  `checkDisplayName`), and `formatDuration` and `getRelativeTime`. It holds no code of its own, so there is one instance of
  every store.
- **scylla-base never imports its SDK** — that would be a cycle.

## Rules that bite here

- A name exported twice by two barrels breaks the facade: `export *` drops both. Keep the
  names of the barrels unique.
- A query factory exported here runs **outside the owner's route guard**, on the permission
  of the consumer. It must check `can(...)` itself (`jobsByPipelinesQueries` is the model).
- A new feature of scylla-base is one more `export *` line here.

## Widget points exported here

Full mechanism: `sdks/core-sdk/AGENTS.md`, "Widgets". Every points object a feature exports from
its `index.ts` reaches a contributor through this barrel, with no extra line: it is covered by
`export * from '@scylla/base/features/*'`. A point is named `<module id>.<key>` by the loader,
from the `points` of its module. This table exists so a contributor finds every point without
opening each feature's own `AGENTS.md`, and a test
(`extensions/scylla-base/src/shell/__test__/points-documented.test.ts`) checks that every point a
module lists is in it.

| Points object | Listed by | Points | Owning feature |
|---|---|---|---|
| `loginPoints` | `LoginModule` | `login.footer` (zone), `login.texts` (text scope), `login.fields` (value) | [`login`](../../extensions/scylla-base/src/features/login/AGENTS.md) |
| `membershipPoints` | `MembershipModule` | `membership.workspaceActions` (zone), `membership.workspaceSection` (zone), `membership.workspaceAddMember` (value), `membership.projectActions` (zone), `membership.projectSection` (zone) | [`membership`](../../extensions/scylla-base/src/features/membership/AGENTS.md) |
| `notificationsPoints` | `NotificationsModule` | `notifications.kinds` (value) | [`notifications`](../../extensions/scylla-base/src/features/notifications/AGENTS.md) |
| `pipelinePoints` | `PipelineModule` | `pipeline.startBadge` (zone): a badge on the start node of a saved pipeline, `pipeline.startPanel` (zone): the body of the panel of the start node (`triggers` fills both) | [`pipeline`](../../extensions/scylla-base/src/features/pipeline/AGENTS.md) |
| `projectPoints` | `ProjectModule` | `project.cardBadge` (zone): after the name on a project card, `project.cardSubtitle` (zone): one line under the name, `project.cardBody` (zone): under the description, `project.cardFooter` (zone): the bottom line of the card, `project.cardPrefetch` (zone): draws nothing, reads the data of the folded sections ahead (`pipeline` fills the badge, the body, the footer and the prefetch, `integrations` the subtitle) | [`project`](../../extensions/scylla-base/src/features/project/AGENTS.md) |
| `trackersPoints` | `LegalModule` | `legal.trackers` (value): the tracker registry, see the rule "no cookie or storage key without a registry entry" | [`platform/trackers`](../../extensions/scylla-base/src/platform/trackers/AGENTS.md) |

Add a row here in the same change that adds `points` to a feature's module.
