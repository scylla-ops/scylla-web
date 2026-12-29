# Jobs

> [Scylla frontend](../../../../../README.md) › `features/` › **jobs** ·
> [agent guide](./AGENTS.md) · [architecture](../../../../../docs/architecture.md)

A **job** is one execution of a pipeline. This module covers everything about runs: listing
them, reading their status, following their logs while they happen, and deleting them.

## What it covers

- **The jobs table** — runs for a pipeline or across an workspace, paginated, with status,
  timing and the nodes each run touched.
- **The job details page** — one run: its status, its timing, the path it took through the
  nodes, and their logs.
- **Status semantics** — what counts as running, what counts as finished, and how a list of
  runs collapses into a single summary.
- **Logs** — the full log of a finished run, and the **live tail** of one still in flight.
- **Cleanup** — deleting selected runs.
- **The Git context** — the commit of a run and the event that started it, the approval of a
  run from a fork, the pipeline file it read (or its errors), the built-in checkout step, and the
  reports of the run to GitHub or GitLab.

## Where it appears

`JobsModule` declares one route: the job details page, at
`/:org/projects/:projectId/pipelines/:pipelineId/jobs/:jobId`.

A job used to have no page of its own — its status lived in a table row and its logs in a modal
opened from that row, so there was nothing to link to. The details page is now the single place
a run is read, and every surface that shows a job links to it: the view action on the jobs
table, a node in its timeline (which opens straight onto that node's log, via a `node` search
param), and the history and last-run cells on the pipeline dashboard. The URL holds the whole view
of the log (the node, the full screen, a line as `#L150`), so a link that someone shares opens
the same view.

The jobs **list**, though, is mounted by [pipeline](../pipeline/README.md) at
`/:org/projects/:projectId/pipelines/:pipelineId/jobs`, behind `PipelineJobsRoute`.

That inversion is deliberate. The jobs list page needs a **Run** button, and running is a pipeline
operation, not a job one. Rather than have `jobs` import `pipeline` to get a mutation — or
duplicate the mutation — `pipeline` owns the route, brings its own Run action, and composes
`JobsPage` inside it. `JobsPage` is therefore one of only two pages in the codebase exported
from a feature barrel, and it is safe because its single consumer is itself lazily loaded.

## How it is built

**Domain** holds `JobEntity`, the log types (`JobLog`, `JobLogStream`) and — more interestingly
— `presenters/jobs-summary.presenter.ts`, which is pure logic with no I/O: `summarizeJobs` turns a list of
runs into counts, `isActiveStatus` and `isFinishedStatus` classify a status. Because these are
plain functions in the domain, the same rules apply on the jobs table, in the pipeline dashboard
and on the org overview, and there is no second opinion about what "running" means.

**Infrastructure** is the repository and its mapper, like every module with one source.
`tailLogs` is the odd one out in the whole codebase: it returns
a `JobLogStream` **synchronously**, since it opens a server stream rather than
awaiting a response. The presentation layer subscribes to it in `tail-job-logs.state.svelte.ts` and
closes it on teardown — a stream is a system outside the framework, and that is what actions and
`*.state.svelte.ts` owners are for, not reactivity.

**Presentation** is the largest layer: a query-key factory module, the `*.queries.ts` factories,
the `jobs-table/` folder holding the table, its columns and its cells
(`JobStatus`, `JobTimeline`, `JobActions`), and the `JobDetails/` page folder. The page is a
header (the facts of the run on one line, and its details on demand), then a split view: the
nodes of the job on the left, as a list with their errors and their bars on the timeline of the
job, or as the graph; the log of the chosen node on the right, which takes the rest of the
viewport. The log can also fill the whole window.

The page reads one stream for the whole job. Each line is read once: its escape codes become
styles over a clean text, and it is an error or not. So the list can show the errors of each
node, and a change of node is instant. The viewer, `jobs-log/JobLogViewer`, writes the clean text
in CodeMirror and draws the colors, the errors and the search as marks on the visible lines only:
a log of many thousand lines stays fast.

The log viewer behaves like an IDE console, and `streamed-log-view.state.svelte.ts` is where that
lives. A live log is a stream, but a document you re-seed is a snapshot, and the gap between the
two is the whole problem: replacing the editor's content on every flush — seven times a second —
resets the scroll offset and destroys any selection the reader had made. So it appends the delta
itself and never re-seeds. Mounting the editor is an attachment for the same reason: CodeMirror
is an outside system, and a `value` prop would invite exactly that replacement.

On top of that it keeps one piece of state — are we still following the tail? — because "always
scroll to the bottom" and "let me read this line" are in direct conflict. Any gesture that moves
away from the end turns following off, any return to the end turns it back on, and a selection
being made holds it off regardless.

`jobsByPipelinesQueries` is worth knowing about: it describes the runs of many pipelines as a
*list* of query options, so the caller fans them out in one batch rather than looping one call
per pipeline — which is how the pipeline dashboard shows a "last run" column without an N+1
storm. `pipeline` and the pages here run them with `createQueries`, sharing one cache.

## The path of a job

A pipeline with a switch, a merge or an error port does not run each node: the job takes a path.
The details page draws it in place of the list of the nodes, as a read-only graph of the nodes of the
pipeline at the start of the job: a node has the colour of its state (green, red, or
yellow with a light that turns while it runs), a closed need is grey and dashed, a node that the path did not
reach is faded with a dashed border, and the chosen ports of a switch are marked. The list says
the same in words: the ports that a switch chose, "Not taken" for a node that the path did not
reach, and the nodes of the error branch of a failure.

The server keeps one status for a node that did not run (`SKIPPED`), whatever the reason, so the
page finds the reason itself (`job-path.presenter.ts`), with the run rule of the runner. A node is
skipped because a node failed, or because its path was closed; only the second is "not taken".

The graph has its own types, mapping and layout, apart from the editor in `pipeline`:
`pipeline` imports this module, and a module cycle is refused, so `jobs` cannot import it back.
It keeps the columns, the cards and the side panel of the editor, so a pipeline looks the same in
both. The icons and the colours of the nodes are in `shared`, which the two modules import.

## Query keys are part of the contract

`JOBS_QUERY_KEY`, `WORKSPACE_JOBS_QUERY_KEY` and `JOBS_QUERY_ROOT` are exported from the
module's public API, not kept private. That is on purpose: when `pipeline` triggers a run, it
must invalidate *the same* cache entries this module reads. Sharing the factory is what keeps
"I clicked Run and the table updated" true. Hand-writing a key array anywhere else silently
breaks it.

## Related modules

- [pipeline](../pipeline/README.md) — owns the route, the Run action, and what a job executes.
- [runners](../runners/README.md) — the machines that pick jobs up.
- [dashboard](../dashboard/README.md) — reads `jobsQueries.byWorkspace` for the overview.

## Related shared pieces

`DataTable`, `createPagination`, `createSelection` and `FeatureHeader` — see
[`@scylla/ui`](../../../../../packages/ui/README.md).
