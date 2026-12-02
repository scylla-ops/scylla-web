# Triggers

> [Scylla frontend](../../../../../README.md) › `features/` › **triggers** ·
> [agent guide](./AGENTS.md) · [architecture](../../../../../docs/architecture.md)

A trigger is what starts a pipeline when nobody clicks Run: a schedule, an inbound webhook, or a
push, a pull request or a tag in the linked repository.
Triggers belong to a pipeline, and the page lives at
`/:org/projects/:projectId/pipelines/:pipelineId/triggers`, behind `MANAGE_TRIGGERS`.

## Five kinds, one union

The domain models trigger sources as a discriminated union on `kind`:

- **Cron** — a schedule. `CronScheduleBuilder` composes the expression so users are not typing
  `*/15 * * * *` from memory, and `mappers/cron.mapper.ts` handles parsing and human-readable formatting.
- **Webhook** — an inbound URL. Calling it starts a run. It carries a signing secret and a
  header for the HMAC signature, so Scylla can verify the caller. Its conditions, on a header or
  on a field of the JSON body, filter the deliveries: one that does not match them starts no run
  and shows as skipped, with the reason.
- **Push, pull request, tag** — an event of the repository linked to the project. Each one has
  rules: globs of branches or of tags, the events of a pull request, `[skip ci]`, the drafts. They
  need a linked repository, so the type picker turns them off when the project has none and
  offers to link one. GitLab calls a pull request a merge request, and the labels follow the
  provider of the link. A pipeline file can also declare these triggers in its `on` table: they
  show in the list, read only, and only the file changes them. In a project of files, a Scylla
  pipeline keeps these triggers, but they start runs only after a workspace admin allows them:
  nobody reviews such a pipeline in a pull request.
- **Unknown** — the forward-compatibility branch.

That third case is worth explaining. When the backend adds a trigger type this frontend has
never heard of, `UnknownSource` is what the mapper produces, and the UI renders "unsupported
trigger type" instead of crashing. Every `switch` over `TriggerKind` must handle it. It is
cheap insurance against a deploy skew that would otherwise blank the page.

Alongside the source, a trigger carries **inputs** — parameters passed to the run, edited
through `TriggerInputsEditor`. Read and write shapes are kept apart: `TriggerEntity` is what you
get back, `TriggerDraft` is what a form produces.

## Operations

| Action | Effect |
|---|---|
| Create / update | define or change the schedule or webhook |
| Enable / disable | pause a trigger, reversibly, keeping its configuration and URL |
| Fire now | run the pipeline immediately, through the trigger |
| Delete | remove it — a webhook's URL is gone for good |

The enable/disable distinction is the one to preserve in the UI. Disabling is a pause; deleting
a webhook invalidates a URL that external systems may be calling, and no amount of recreating
brings the old one back.

**Fire now** is the operation that crosses module boundaries: it creates a job, so
`triggerMutations.fireNow` refreshes the pipeline's run list as well as its own. That key is
spelled out locally rather than imported from [jobs](../jobs/README.md): one array is not worth a
module edge, and the graph is cheaper kept acyclic. Without the second invalidation the user
would fire a trigger and see nothing change on the runs page.

## Secrets

A webhook trigger's signing secret is shown once, at creation, and is never retrievable
afterwards — the same reveal-once handling as [apps](../apps/README.md) and
[secret](../secret/README.md). Copy it or lose it; never store or log it.

## Structure

**Domain** holds the entity, the source union and the repository contract.
**Infrastructure** is the standard interface / gRPC impl / mapper trio, with the mapper
responsible for turning an unrecognised proto kind into `Unknown` rather than throwing.
**Presentation** splits into the table (`triggers-table/`, with cells for source and status), the
editor page (`triggers/new`, `triggers/:triggerId/edit`, composing the cron builder and the inputs
editor in titled sections), and an overview
card summarising what is scheduled. The **panel of the start node** (`ui/pipeline-panel/`) shows
the triggers of one pipeline in its blueprint, with their last and next run: a widget injection
fills the zones that `pipeline` owns, because `pipeline` cannot import this module.

## Related modules

- [pipeline](../pipeline/README.md) — what a trigger starts, and the start node that shows the
  triggers (`pipelinePoints`).
- [jobs](../jobs/README.md) — the runs it produces.
- [shell](../../shell/README.md) — the shell and its "What's new" dialog.
- [onboarding](../onboarding/README.md) — `release-notes.ts`, where a release is announced.
