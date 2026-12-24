# `features/triggers` — agent guide

What starts a pipeline without a human: schedules, webhooks, and the push, pull request and tag
events of the linked repository.

**Layer** `features/` · **id** `triggers` · **DI key** `triggersRepository`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts` (it reads
  `repositoryLinkQueries` and the `RepositoryLink` type of `integrations`, and
  `pipelineQueries.byId` of `pipeline` for the origin of the pipeline, and the Git events of
  `pipeline`: `createGitEvents`, `GitEventsDialog`, `GitEventsNote`).
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## Public API — `index.ts`

```typescript
type TriggerEntity, TriggerDraft, CreatedTrigger
type TriggerSource, TriggerInput, TriggerKind
type WorkspaceTrigger                 ← a trigger of the workspace search, with its pipeline and project
triggerQueries, triggerMutations, TRIGGERS_QUERY_KEY
```

The
factories in `presentation/triggers.queries.ts` resolve the repository through
`getModuleDomain('triggers')` per call, and a component runs them with `createQuery` /
`createMutation` from `@scylla/core-sdk`.

Never add: `triggers.module.ts`, pages, and never a `.svelte` component — a barrel that exports
one cannot be tree-shaken out of whoever imports it for a type.

## Data contract

`TriggersRepository` — `domain/repository/triggers.repository.ts`:

| Method | Returns |
|---|---|
| `listByPipelineId(pipelineId)` | `TriggerEntity[]` |
| `searchWorkspace(search, signal?)` | `WorkspaceTrigger[]` — one page of `ListWorkspaceTriggers` whose name, pipeline or project holds the text. `triggerQueries.search`, for the command bar |
| `getById(triggerId)` | `TriggerEntity` |
| `create(pipelineId, TriggerDraft)` | `CreatedTrigger` |
| `update(triggerId, TriggerDraft)` | `TriggerEntity` |
| `deleteById(triggerId)` | `void` |
| `setEnabled(triggerId, enabled)` | `TriggerEntity` — `triggerMutations.setEnabledOf()` takes the trigger in its variables (the command bar) |
| `fireNow(triggerId)` | `string` — the created job id |

Each method rejects with a `ScyllaError` on failure. Reach it from `triggers.queries.ts` only — never from a component.

## The `TriggerSource` union

`domain/entities/trigger.entity.ts` holds the heart of the module:

```typescript
TriggerSource = CronSource | WebhookSource | GitSource | UnknownSource   // discriminated on `kind`
GitSource = PushSource | PullRequestSource | TagSource                   // need a linked repository
TriggerKind = TriggerSource['kind']   // 'cron' | 'webhook' | 'push' | 'pullRequest' | 'tag' | 'unknown'
```

- **Always narrow on `kind`**; never read `.cron` off a bare `TriggerSource`.
- **`'unknown'` is deliberate forward-compatibility.** A backend that adds a trigger type must not
  crash this UI. Every `switch` needs an `'unknown'` branch rendering a graceful "unsupported
  trigger type" — do not `throw`, do not fall through, do not assume exhaustiveness.
- `TriggerDraft` / `TriggerSourceDraft` are the *write* shapes (what a form produces); the
  entity is the *read* shape. Keep them distinct. A Git source has no read-only field, so its
  draft is the source itself.
- **`fromFile` is a trigger of the `on` table of a pipeline file.** It has no row on the server: no
  switch, no action, no selection in the list, and its edit page shows a message, not the form.
- An empty list of globs is each branch or each tag. A pull request rule with no event is each
  event on the server, so the form asks for one event at least.
- **`TriggerInput` is a word of the product**, as in the protos and the "Inputs" of the form: a
  value that the trigger gives to the run. It is not the input of a repository call; the write
  shape of a trigger is `TriggerDraft`.

## Layout

```
triggers.module.ts                   route + DI wiring (private; registry only)
index.ts                             public API
domain/
  entities/trigger.entity.ts         TriggerEntity, TriggerDraft, CreatedTrigger, the union above,
                                     TriggerInput
  structs/cron-expression.struct.ts  CronExpression, and the 5-field rule of the server:
                                     isCronExpressionValid
  structs/git-glob.struct.ts         GitGlob, MAX_GLOBS (32), gitGlobIssue
  structs/webhook-condition.struct.ts  WebhookCondition, MAX_CONDITIONS (32), the issues of a
                                     header name, a JSON pointer and a value
  repository/triggers.repository.ts
infrastructure/
  default-triggers.repository.ts      TriggerServiceClient → TriggerEntity
  grpc-trigger.mapper.ts
widget-injections/pipeline-triggers/ fills the zones of the start node of `pipeline`
                                     (MANAGE_TRIGGERS): the count and the triggers panel
presentation/
  triggers.commands.ts               the list and "Create trigger...", for the search bar
  triggers.queries.ts                every read and write, as query/mutation options
  ui/Triggers/Triggers.page.svelte
  ui/TriggerEditor/TriggerEditor.page.svelte   creates or edits a trigger of a pipeline
  messages/triggers.messages.ts      every string — `lingui extract` cannot read `.svelte`
  messages/trigger-panel.messages.ts the strings of the panel of the start node
  ui/components/TriggersHeader/, TriggersOverview/ (one line in a box under 640 px), index.ts (local barrel)
  ui/components/trigger-form/        TriggerForm, TriggerFormSection,
                                     CronScheduleBuilder/, TriggerInputsEditor/,
                                     TriggerKindSelect/ (the Git kinds off with no link),
                                     GitRulesFields/, GlobChipsInput/, GitVariables/,
                                     ConditionsEditor/ (the conditions of a webhook)
  ui/components/GitTriggerNotes/     the two fixed rules: forks, one run per commit
  ui/trigger-kind-icons.registry.ts  the icon of each kind
  ui/pipeline-origin.state.svelte.ts a file pipeline and the path of its file (READ_PIPELINE)
    TriggerEditorView/               the body of the editor page
      trigger-editor-view.state.svelte.ts   the trigger to edit (from the list), and the way back
  ui/triggers-table/                 TriggersTable + triggers-table.columns.ts + cells
  ui/pipeline-panel/                 the parts of the start node of a pipeline (blueprint)
    TriggerCountChip/                the number of triggers, on the start node
    PipelineTriggersPanel/           the triggers of the pipeline: the rows of the file (read
                                     only), the rows of Scylla (switch, edit, delete), the inline
                                     form of a schedule (ScheduleQuickForm), "Add trigger"
                                     (pipeline-triggers-panel.state.svelte.ts)
  mappers/cron.mapper.ts             the cron text ↔ the model of the builder
  mappers/cron-timezone.mapper.ts    the local time ↔ UTC (the server reads UTC)
  mappers/trigger-form.mapper.ts     the form ↔ the draft of a trigger
  mappers/triggers-navigation.mapper.ts   a pipeline and a trigger → the list and editor pages
  presenters/cron.presenter.ts       WEEKDAYS, describeCron
  presenters/trigger-source.presenter.ts   the labels of the kinds ("Merge request" on GitLab),
                                     the summary of a Git row, the hints, the variables, the notes
  presenters/trigger-panel.presenter.ts    the rows of the panel: groups, summary, last run,
                                     next run, the kinds to add, a free name
```

## Routes & nav

| Mount | Path | Permission | Component |
|---|---|---|---|
| `project` | `pipelines/:pipelineId/triggers` | `MANAGE_TRIGGERS` | `Triggers.page.svelte` |
| `project` | `pipelines/:pipelineId/triggers/new`, `pipelines/:pipelineId/triggers/:triggerId/edit` | `MANAGE_TRIGGERS` | `TriggerEditor.page.svelte` |

`mappers/triggers-navigation.mapper.ts` builds every URL between the list and the editor, and
`toRepository(projectId)`: the project route `settings/repository` of `integrations`, where a
person links a repository. Import it as a namespace: `triggersNavigation.toEdit(pipelineId,
triggerId)`. `toCreate(pipelineId, kind)` adds `?kind=`: the editor starts on that kind (a
schedule for a kind that it does not know).

**No nav entry** — reached from a pipeline. Its crumb is "Triggers" only: the crumb of
`pipelines/:pipelineId` (`pipeline`) names the pipeline before it.

One permission covers read and write: seeing a webhook's configuration is close enough to
holding it that they are not split.

## Rules that bite here

- **`fireNow` creates a job**, so `triggerMutations.fireNow` invalidates the pipeline's jobs list
  as well as `TRIGGERS_QUERY_KEY` — otherwise the run the user just started appears nowhere. That
  key is **spelled out locally**, not imported from [`features/jobs`](../jobs/AGENTS.md): one
  array is not worth a module edge, and the graph is cheaper kept acyclic. `jobs`' own
  `JOBS_QUERY_KEY` is the authority — if it changes, this must follow.
- **Do not re-invalidate at the call site.** `triggerMutations` already does it in `onSuccess`.
- **`setEnabled` is optimistic**, with a rollback in `onError`: the switch has to move under the
  pointer, and a round trip's worth of "nothing happened" on a toggle reads as a broken control.
  Keep the rollback honest if you touch it.
- **`onCreated?.(await mutateAsync(draft))` is a trap** — optional-call short-circuits, so with no
  callback the argument is never evaluated: nothing is created. `TriggerForm` awaits into a
  binding first, then calls `onSaved(created)`. Do not fold it back.
- **The trigger editor is a page, not a dialog.** The form has a name, a type, a schedule builder
  or a signature header, and a list of inputs: too much for a modal. The edit page reads the
  trigger from the same list query as the triggers page, so it adds no repository call. An id that
  is not in the list that loaded shows "does not exist". A list that did not load shows its error
  with a retry, and an edit with no list shows the skeleton: the form with no trigger is the one
  that creates. `create` and `update` are the same
  mutations as before.
- **The editor page has the layout of the role editor.** It uses the full width of the frame. On
  a wide screen, General and Schedule (or Webhook) are in the left column, and Inputs is in the
  right column. Only the sections scroll; the Cancel and Create bar stays below them, out of the
  scroll area.
- **The second line of the status cell is short**: a relative time (the last fire of a webhook or a
  Git trigger, the next fire of a cron) with the whole date in its `title`, or "disabled", with
  "URL returns 404" in the `title` of a webhook. A longer text does not fit the column. A next fire
  in the past shows "now", never "5 min. ago", which reads as the last fire.
- **A webhook can have conditions on each delivery**: a header or a field of the JSON body (a
  JSON pointer), with `is`, `matches` (a glob) or `is one of`. All must match. They are in the
  right column, above Inputs. A field shows its error once it loses the focus, and Save stays off
  while a condition is not valid. A delivery that does not match makes no run: the server records
  it as `skipped` with the reason, and the status cell shows "Skipped" with the reason in a
  tooltip. It is not a failure. A cron time also skips while a job of the trigger waits for a
  runner: the server makes no new job. `skipReasonText` (exported) gives that reason in the
  language of the reader, and any other reason as the server wrote it. `FireTriggerNow` does not read the conditions. In the
  table, a badge beside the address shows the count of the conditions, on one line: the row stays
  56 px high. A condition with a
  source or an operator newer than this build makes the webhook an `'unknown'` source, so the
  form never sends back a list it could not show.
- **The webhook secret is shown by the editor page.** After a create that returns a secret, the
  page shows `SecretRevealDialog` and goes back to the list only when it is closed. Leaving
  earlier would lose a secret that cannot be fetched again.
- **The actions of a row are Fire now and a menu** (`TriggerActions`, on `RowActions`): Edit, then
  Delete. A trigger of a pipeline file has no action: an empty box of the same width keeps its
  switch at the place of the others in a card.
- **Enable/disable ≠ delete.** `setEnabled` is reversible and preserves configuration; deleting
  a webhook trigger invalidates its URL forever. Keep them distinct in the UI.
- Webhook secrets follow the reveal-once rule: shown at creation, never re-fetchable. Never
  store or log one.
- Cron parsing/formatting lives in `mappers/cron.mapper.ts`; `CronScheduleBuilder` is the only place that
  composes an expression. Do not hand-roll cron strings in a component.
- **`CronScheduleBuilder` does not emit on mount**, deliberately: its parent seeds its own state
  from the same string, so a mount-time emit only re-sends what the parent already has.
- **The form holds the local expression.** `convertCronToLocal` runs at the seed,
  `convertCronToUTC` runs in `buildTriggerDraft`, and nothing else in the form converts. An edit
  gives `storedCronExpression` to `buildTriggerDraft`: a schedule that did not change goes back as
  the server stored it. A place that copies a trigger sends `source.expression` as it is.
- **The form is seeded once.** `TriggerForm` reads its `$state` initializers when it mounts, and
  the page mounts it again for another trigger. Do not add an effect that watches `trigger`.
- **The Git kinds need a linked repository.** The editor and the list read
  `repositoryLinkQueries.byProject` of `integrations`. It runs only with `READ_REPOSITORY_LINK`:
  without it, or while it loads, the link is unknown and the Git kinds stay on (the server answers
  `NO_REPOSITORY_LINK`). Only a known absent link (`null`) turns them off, with "Link a repository
  first". The provider of the link names the pull request ("Merge request" on GitLab).
- **A file pipeline takes its Git triggers from the `on` table of its file.** The type picker turns
  the Git kinds off there, and the list names the file of a trigger from the file.
- **The start node of a pipeline shows its triggers** through the zones of `pipelinePoints`
  (`pipeline`), filled by `PipelineTriggersWidgetInjection`, which the extension registers. The
  `pipeline` module cannot import this one: this one imports it. The panel shows the rows of the
  file read only and the rows of Scylla with a switch and a menu (`RowActions`). The lock of a row
  of the file has the size of the button of the menu, at its place. "Add trigger" offers a schedule
  and a webhook only on a file pipeline or with no linked repository; a schedule opens an inline
  form, each other kind the full editor. A Git row of an editor pipeline shows no opt-in state
  of the admin yet.
- **A Scylla pipeline of a project of files needs the opt-in of an admin for its Git kinds.** The
  state, the dialog and the note are in `pipeline` (`createGitEvents`), so each page that shows
  the Git triggers reads the same state. The type picker turns the Git kinds off with the reason
  (`gitOff: 'notAllowed'`) and, for an admin, "Allow Git events", which opens the dialog once the
  menu is closed. The list shows `GitEventsNote` above the triggers when a Git trigger waits, or
  while the opt-in is on (an admin revokes it there).
- **The notes about the forks and one run per commit are fixed rules, not options.** They show in
  the Git form and under a list with a Git trigger.
- **New strings go in `messages/triggers.messages.ts`, never inside a `.svelte`.** Extraction does not
  read components, so a message declared there vanishes from the catalogs without failing a gate.
- **A bits-ui select or menu lives in a floating layer**, which floating-ui leaves
  `visibility: hidden` under jsdom: `getByRole('option')` finds nothing. Use `findFloating` from
  `test/render.ts`.

## Before done

`pnpm typecheck && pnpm lint && pnpm depcruise && pnpm depcruise:cycles && pnpm i18n:collisions`
— all clean.
New strings: `pnpm extract && pnpm compile`.
