# `shared` (scylla-base) — agent guide

The code that two or more Scylla features share **and that has a business meaning**, so it
cannot go to `@scylla/ui`.

**Folder** `extensions/scylla-base/src/shared/` · alias `@shared/*` (scylla-base only)

## Import rules

- **`shared/` MUST NOT import `features/`, `shell/` or `platform/`** (`shared-is-generic`, error).
  It may import `@scylla/ui` and `@scylla/core-sdk`.
- The features of scylla-base import it by path (`@shared/utils/scylla-error.ts`). No other
  extension does: `ScyllaError` reaches them through `@scylla/base-sdk`.
- Generic UI does not go here. Could it live in another product, unchanged? Then it goes to
  [`@scylla/ui`](../../../../packages/ui/AGENTS.md).

## Structure

```
utils/
  scylla-error.ts                    ScyllaError, ScyllaErrorCode, refusalOf
                                     (exported by @scylla/base-sdk)
  account-validation.ts              checkEmail, checkNewPassword, checkPasswordConfirmation,
                                     checkUsername, checkDisplayName (exported by @scylla/base-sdk)
  date-utils.ts, byte-size.ts, slug.ts, status-config.ts, job-status.utils.ts, toast-messages.ts
domain/structs/job-status.struct.ts  JobStatus, isActiveStatus, isFinishedStatus: the status of a
                                     job, which `jobs` and `apps` both read (`jobs` re-exports it)
domain/structs/api-token.struct.ts   ApiToken, TokenLimits, TokenPreset, TokenExpiry, expiryStateOf:
                                     the API tokens of the apps and the personal tokens
domain/structs/custom-icon.struct.ts CustomIcon, CustomIconChange: the icon that an admin gives
                                     to a thing of a workspace (a runner); `glyph` of an image
                                     and the change `avatar`: a glyph avatar (an App only)
domain/structs/runner-label.struct.ts RUNNER_LABEL_PATTERN, MAX_RUNNER_LABELS, runnerLabelIssue,
                                     sameRunnerLabels: the rule of a label of a runner, as the
                                     server checks it (`apps` and `pipeline` both use it)
infrastructure/grpc/wrappers.ts      proto helpers, and `required`: the entity a response must carry
                                     (MALFORMED_RESPONSE when the server left it out)
infrastructure/grpc/api-token.mapper.ts  apiTokenToDomain, limitsToProto, expiryToProto
infrastructure/grpc/icon.mapper.ts   iconToDomain, iconChangeToProto, glyphAvatarToDomain,
                                     glyphAvatarToProto: `scylla.common.v1.Icon`
presentation/ui/index.ts             `@shared/presentation/ui`
  data-display/                      StatusBar, STATUS_ICONS / getStatusIcon,
                                     Identity, IdentityAvatar, identityKindOf, userName,
                                     systemActorProfile (Scylla, with the Scylla head),
                                     userSecondaryLine, IdentityKind, UserIdentityProfile,
                                     AvatarLook (the photo, the color, the glyph of an App:
                                     IdentityAvatar shows them, the chosen color through CSS
                                     variables, so the class of a caller still wins),
                                     ProviderMark, JobRunMark, FragmentIcon, VersionBadge (the
                                     library: pipeline and marketplace), RunnerLabels (the labels
                                     of a runner, a pipeline or a job; the labels of the machine
                                     in outline, after the others), WorkspaceIcon (the icon of a
                                     workspace in each place that names one; a caller gives
                                     `imageUrl`, because shared cannot import platform),
                                     HighlightCard (a highlight of a release: the tile of its
                                     icon, the title, the text and a link that the whole card
                                     opens; the release notes page and the What's new dialog),
                                     MarkedText (a text with the words of a search underlined,
                                     as in the command bar)
  forms/                             TokenForm, ApiAccessCard, RunnerLabelsField (a list of labels
                                     to change: add with Enter or Add, remove with the x of a
                                     label, the issue of `runnerLabelIssue` under the field;
                                     `autofocus` in a dialog or a popover puts the caret in the
                                     field, not on the x of the first label)
presentation/presenters/job-run.presenter.ts  JobRun, jobShortId: the job of a JobRunMark;
                                     cancelReasonOf: why the server cancelled a job
                                     (`QUEUE_FULL`), as a sentence and a short tag. The tooltip
                                     of a JobRunMark, the jobs table, the project card, the
                                     pipeline panel and the palette show it
presentation/presenters/load-failure.presenter.ts  isLoadFailed, loadFailureOf: the error of a list
                                     shows only with no data, also during its new try; the props
                                     of its `ErrorState`, with the reason of the server, or the
                                     text of `absent` for the codes that say "does not exist".
                                     titledLoadFailureOf: the same with a title that says what did
                                     not load. errorTextOf: the text of an error, never the raw one
presentation/presenters/workspace-icon.presenter.ts  workspaceIconProps, the default glyph and color
presentation/presenters/search-marks.presenter.ts  searchWords, matchesWords, markParts: the words
                                     of a search (the case and the accents do not count), and the
                                     parts of a text that MarkedText underlines
presentation/presenters/node-kind.presenter.ts  NodeKind, nodeIcon, KIND_TONES, scriptPreview: the icon,
                                     the colours and the line of code of a node, in the editor of
                                     `pipeline` and in the graph of a job
presentation/bulk-delete.state.ts    createBulkDelete: the bulk delete of a list, for
                                     `createFeatureSelection`: one message, no toast for each item
presentation/command-bar-request.state.svelte.ts  requestCommandBar, commandBarRequests: a part
                                     out of the top bar (a highlight of a release) opens the
                                     command bar; GlobalSearch of the shell reads the count
presentation/ui/layout/AuthLayout/     AuthLayout: the frame of the public pages; import it by path
presentation/ui/UnsavedChanges/       holdLeave: the page asks before the user leaves unsaved work; import it by path.
                                     UnsavedChanges: the same with its dialog, for a form that is a
                                     whole page (`dirty`: a value that is not saved)
presentation/ui/layout/LogoMark/     LogoMark: the four dots of the mark, with a state (idle, waiting, lit)
presentation/ui/layout/flow-controls.ts  FLOW_CONTROLS_CLASS: the zoom buttons of a Svelte Flow
                                     canvas, with no clip (the editor, a fragment, the job graph)
locales/                             the catalog of these files
```

## `ScyllaError` — the error contract

A repository method returns `Promise<T>` and rejects with a `ScyllaError`. The transport of
[`platform/grpc`](../platform/grpc/AGENTS.md) makes every failed gRPC call into one: a repository
only awaits the call. There is no Result type.

```typescript
queryFn: () => repository().listByProjectId(projectId),        // no catch, no unwrap

try {                                                           // a caller that branches
  await repository().setAppSecretLabel(id, label);
} catch (error) {
  if (ScyllaError.from(error).isAlreadyExists()) return null;
  throw error;
}
```

- `new ScyllaError(message, { code, cause })`. `code` is a `ScyllaErrorCode`, not a `string`:
  the gRPC-Web status names (derived from `GrpcStatusCode`, imported as a type only — nothing
  lands in the bundle) plus the codes we mint. A code compared anywhere must exist in that
  union, so add yours there first. With no `code`, it is `UNKNOWN_ERROR`.
- `ScyllaError.from(value)` reads any thrown value: a `ScyllaError` stays as it is, an error with
  a gRPC `code` string keeps it, anything else (a bug, a `TypeError`) is `UNKNOWN_ERROR`. Use it
  in a `catch`, where the value is `unknown`.
- `userMessage()` gives a message of this app as it is, whatever its code. A **raw** message
  (`raw: true`: the text of the server, set by the transport, or of an exception, set by
  `from`) shows only for the codes that the user can act on (`USER_FACING_CODES`). For
  `UNAVAILABLE`, `PERMISSION_DENIED` and every other raw message, it gives a fixed text: a
  server fault or a bug never shows its text.
- **A `new ScyllaError` is a message for the user**: write it with `` t`…` ``. A broken contract
  of the server (an answer without its entity) is a bug: throw a plain `Error`, and the user
  sees the generic message.
- `log()` writes a server fault or a bug (`INTERNAL`, `UNKNOWN_ERROR`, …) with `console.error`,
  in production too: it is what a user can send to the support. A refusal of the server
  (`EXPECTED_CODES`: the user-facing and transient codes, `ABORTED`, `PERMISSION_DENIED`,
  `UNAUTHENTICATED`, `CANCELLED`) is a normal answer: it is written in development only. The line
  names the call (`rpc`, set by the transport): `[ScyllaError] NOT_FOUND
  scylla.secret.v1.SecretService/ListSecrets: no such secret`. Do not write a message of your own
  for the log: the name of the call is exact for every call.
- `isTransient()` is true for `UNAVAILABLE`, `DEADLINE_EXCEEDED`. `retryQueryError` retries only
  these.
- `isConflict()` is true for `ABORTED`: the server refused a write because the item changed
  since it was read. It is not transient: sending the same call again does not resolve it. The
  protos do not carry the version, so a page cannot send one. On a mutation, `reportQueryError`
  tells the conflict and invalidates every query. `userMessage()` has no sentence for it: a query
  that gets the code shows the generic text. `mutationMessage()` is the text of a failed write:
  the sentence of the conflict for `ABORTED`, else `userMessage()`. The toast and a page that
  shows the failure of its save (the pipeline editor) use it, so they say the same.
- When a generic code means something more precise for one call, catch it in the repository,
  and throw a new `ScyllaError` (see [`login`](../features/login/AGENTS.md):
  `UNAUTHENTICATED` → `INVALID_CREDENTIALS`), rather than special-casing it in every consumer.
- `refusalOf(call)` gives the message of a `FAILED_PRECONDITION` and throws any other error:
  for a page that shows the refusal beside a field.
- **Do not add an `onError` toast to a query or a mutation.** `reportQueryError`
  (`shell/presentation/report-query-error.ts`, the `onQueryError` of `ShellModule`) already
  toasts every error, and you would double it.

## `Identity`: one way to show a person, a runner or an app

`Identity` shows an actor everywhere: the users list, the member lists, the holders of a role,
the pages of a user. The `kind` (`IdentityKind`) shows in the avatar, so the reader sees who it
is before the name:

| `kind` | Avatar | Second line (`row`) or label (`cell`) |
|---|---|---|
| `person` (the default) | circle, initials, primary tint | the email, else `@username` |
| `person` with `self` | solid primary circle, and a "You" badge | the email, else `@username` |
| `runner` | rounded square, bot icon, info tint | "Runner" |
| `app` | rounded square, blocks icon, border | "App" |
| `profile={undefined}` | dashed circle with "?" | none |

`identityKindOf({ actorKind, runner })` gives the kind from the server: `user` is a person, an
App with `runner` is a runner, and another App is an app. The name is the display name, else the
username. `profile={undefined}` is an actor that no list knows any more: it shows "Deleted user",
never an id. `missing="unknown"` shows "Unknown user" instead, for a list that cannot name the
user (a grant never outlives its user, so a holder that the page cannot look up is not deleted).
`userName(user)` gives the same name as a string, for a sentence or a select.

| `format` | Avatar | For |
|---|---|---|
| `mention` | 16 px | A name in a sentence. The reader is "You". |
| `chip` | 16 px, in a pill | A picked actor in a field. With `onRemove`, an "x" button named "Remove <name>". The reader is "You". |
| `cell` | 24 px | One line: a short list (the holders of a role) or an option of a picker. |
| `row` (the default) | 32 px | Two lines, for a table. |
| `header` | 48 px | The `h1` of a detail page, with a badge: "You", the kind of a machine, else `@username`. The email of a person under it. |

`IdentityAvatar` is the avatar alone, at 16 (one letter), 20 (a row of the command bar), 24 (a
stack of avatars), 32, 48 or 72 px (a card). A new photo, new initials or a new glyph cross-fades
with the old one, and a new color fades in CSS. `online` puts a dot on a runner. The prop type, `UserIdentityProfile`, is structural: `shared/` cannot import
`features/user`, and a `UserSummary` or a `UserEntity` of that module fits it. An app gives its
name as `displayName` and an empty `username`.

## The account checks

`account-validation.ts` holds the account rules of the backend, checked before a call. Each
check has the shape of `FormItem.validate` (a message descriptor, or `undefined`): the email
format, a new password of 8 to 255 characters (counted in characters, as the backend counts
them) and not spaces only, a confirmation equal to the new password, a username with no '@' and
255 bytes at most, a display name of 100 characters at most. The forms of `login` and `user` use
them, and `@scylla/base-sdk` exports them (`@scylla/base/account-validation`) for the forms of
other extensions: keep their messages, the msgids are shared.

## The token form

`CopyBox` (`presentation/ui/data-display/`) shows a value to copy, also a secret that the user can
reveal. `footer` adds a row under the value, `faded` shows a value that no longer works (no
copy), and `overlay` puts an action over the value (the expired join code of a new runner). The
copy and eye buttons are centered vertically on the value, not on its first line, and not on the
footer. `presenters/token-labels.presenter.ts` gives the words of the limits and of the expiry of a
token; the apps and the personal tokens use it.

`TokenForm` (`presentation/ui/forms/`) is the form of a new API token: the name, the life (7, 30,
90 or 365 days), the limits (a preset, or the boxes of `token-actions.struct.ts`: a changed box
gives the preset `custom` with the methods of the checked boxes) and the projects. The caller
gives the projects and the hint, because `shared/` cannot read the projects. The app tokens use
it, and the personal tokens must use it too. When the server gets a new method, add it to its
box in `ACTION_GROUPS`.

## The frame of the public pages

`AuthLayout` (`presentation/ui/layout/AuthLayout/`) has a panel with the mark at `lg` and up, then a centered
column with the logo, the title, the optional description, the content and a `below` snippet. The
pages of `login` and the page of an invitation use it.

The mark of the panel is `LogoMark`, an inline SVG: `mark` gives the state of its dots. `waiting`
turns it (scylla-spin) and greys the dots, `lit` lights them clockwise. With reduced motion the
grey dots pulse and do not turn. `leaving` fades the column and moves it right, under the curtain of
the arrival (`features/login`).

The column is centered, so a part that opens in it moves what is above by half of its height.
`holdTop` keeps the top of the column where it is from the moment it is true: only what is under the
part moves. A new width of the window centers the column again, then keeps this place
(`auth-layout.attachments.svelte.ts`). The mark of the panel stays in the middle of the window when
the page is taller.

Import it by path. Do not add it to `@shared/presentation/ui`: that barrel holds `CopyBox`,
`StatusBar` and `TokenForm`, and a public page would load them in its chunk.

## Rules that bite here

- **One format for a duration, an age and an empty value: `date-utils.ts`.** `formatDuration` (two
  units at most: "1 min 12 s", "19 d 10 h"), `formatCoarseDuration` and `formatAge` (one unit),
  `getRelativeTime` ("3 h ago"), `NO_VALUE` (the mark of nothing). A number and its unit have a
  no-break space between them, also in a message (`\u00a0`). `one-format.test.ts` checks it.
- **`refusalOf(result)`** is for a call whose FAILED_PRECONDITION a page shows itself, beside a
  field: it gives the server message as data (`null` on success) and throws any other error. A
  `mutationFn` that returns it keeps the global toast from showing the same message a second
  time. Use it only when the page shows the message.

- `status-config.ts` / `job-status.utils.ts` are borderline — they encode status *presentation*
  (colour, icon, label), not business rules. Keep it that way; job semantics belong in
  `features/jobs`.
- Adding to `shared/` needs a second real usage. One usage stays inline.
- `StatusBar` puts `data-item-id` on each segment: the onboarding tour points at the last one.
- **`JobRunMark` is one run of a strip of runs**: the bars of the pipelines list and the strips
  of the dashboard. It is a button that opens the job (`onSelect`), or a link to the job page
  when the caller gives `href` (a middle click opens a new tab; `onSelect` runs before the router
  follows the link). It has the label "Job <id>: <status>", a ring on keyboard focus, and a
  tooltip: the short id, the branch or the tag, the status, the title, the time and the duration. The caller gives the size and the color in
  `class`, or the color as a child (`ChartSegment`). Use it for each new mark that opens a job.

## Before done

`pnpm typecheck && pnpm lint && pnpm depcruise && pnpm depcruise:cycles && pnpm i18n:collisions`
— all clean.
