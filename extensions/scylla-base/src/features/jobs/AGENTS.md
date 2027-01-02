# `features/jobs` — agent guide

Pipeline runs: their status, their logs, and the live tail of both.

**Layer** `features/` · **id** `jobs` · **DI key** `jobsRepository`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts` (`apps` for the
  runner of a job and its icon, `integrations` for the reports of a job and the Integrations URL, `user` for
  the name of the person who approved a job).
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## Public API — `index.ts`

```typescript
type JobEntity
type JobEvent, JobFilter              ← the filters of a list of jobs
type NewestJobsQuery                  ← the newest jobs of a workspace, by status and period
type JobStats, JobFigures, JobOutcomes, JobBucket, JobGroup, JobStatsQuery,
     JobStatsBucketSize, JobStatsGroupBy, JobStatsOrder   ← the figures of GetJobStats
decidedJobs, successRate, successRateChange               ← the rules of the success rate
type JobLog, JobLogStream
type JobsSummary, JobStatus
summarizeJobs, isActiveStatus, isFinishedStatus
JOBS_QUERY_KEY, WORKSPACE_JOBS_QUERY_KEY, JOBS_QUERY_ROOT
jobQueries, asJobFeed, WORKSPACE_JOBS_WINDOW
type PeriodScope, JobStatsShape, NewestJobsShape   ← the inputs of jobQueries.stats / .newest
jobsByPipelinesQueries, type PipelineHistory   ← the history of the pipelines list (30 jobs each);
                                        it does not read a pipeline that a delete takes away
loadJobsPage                          ← a loader, not the page
```

The
factories in `presentation/jobs.queries.ts` resolve the repository through
`getModuleDomain('jobs')` per call, and a component runs them with `createQuery` /
`createMutation` from `@scylla/core-sdk`.

`dashboard` and `pipeline` run the same factories with `createQuery` / `createQueries`, and
share the *same* cache entry as this module's pages.

`loadJobsPage` is a **loader** (`() => import(…)`), never the component. `pipeline` composes this
page behind its own route because it owns the "Run" action, and a `.svelte` re-exported from a
barrel cannot be tree-shaken out of whoever imports that barrel for something else —
`pipeline` imports `JOBS_QUERY_KEY` from here. A function keeps the chunk separate.
`JobDetails.page.svelte` is mounted by this module's own route, so it
stays private.

Never add: `jobs.module.ts`, and never export a `.svelte` component from this barrel.

## Data contract

`JobsRepository` — `domain/repository/jobs.repository.ts`:

| Method | Returns |
|---|---|
| `getByPipelineId(id, pagination?, filter?)` | paginated `JobEntity` list, only the jobs that match the filter |
| `getByWorkspaceId(...)` | paginated `JobEntity` list |
| `getNewestByWorkspaceId(query, signal?)` | `JobEntity[]` — one page, newest first, `JOB_VIEW_SUMMARY` (no node). `query.text` finds a job by its id, branch, tag, pipeline or project. The signal stops the call |
| `getStats(query)` | `JobStats` — `GetJobStats`: totals, buckets, groups, previous period |
| `getById(jobId)` | `JobEntity` |
| `deleteById(jobId)` | `void` |
| `rerun(jobId)` | `string` — the id of the new job |
| `cancel(jobId)` | `void` |
| `approve(jobId)` / `reject(jobId)` | `JobEntity` — the job from a fork after the decision |
| `getLogs(...)` | `JobLog[]` |
| `getFilesUrl(jobId, nodeId)` | `string`: the link that downloads the zip of a node, for 5 minutes |
| `tailLogs(jobId, nodeId?)` | **`JobLogStream` — synchronous, not a Promise** |

`tailLogs` is the one non-`Promise` method in the codebase: it opens a server stream and returns
the handle immediately. It is a genuine outside-the-framework subscription, so it belongs in
`tail-job-logs.state.svelte.ts` — and **the stream is always closed on teardown**. A failure of
the stream ends the iteration of `logs` with a throw: the state logs the failure, exposes it as
`error`, and keeps the lines read before it. `isError` is set only when no line was read: the
panel then shows the error instead of an empty log; after some lines, it says under them that
the live tail stopped. Both have "Try again" (`retry`): the stream starts again from its first
line, and the lines on screen stay until the new stream has as many.

Each method rejects with a `ScyllaError` on failure. Reach it from `jobs.queries.ts` only — never from a component.

## Layout

```
jobs.module.ts                       DI wiring + the job details route (no nav)
index.ts                             public API
domain/
  structs/job-stats.struct.ts        JobStats and its parts, JobStatsQuery, successRate,
                                     successRateChange (pure, tested)
  entities/job.entity.ts             JobEntity, JobFilter, NewestJobsQuery, JobEvent, JobNode,
                                     JobNeed (the snapshot of the nodes: the graph of the job),
                                     JobNodeExecution (with the ports that a switch opened),
                                     NodeExecutionState, JobLog, JobLogStream, and the Git
                                     context: JobSource, JobApproval, PipelineFileRef,
                                     PipelineFileError, JobCheckout; the files that the nodes keep:
                                     JobFiles, NodeFiles, FilesOutcome
  repository/jobs.repository.ts
infrastructure/
  default-jobs.repository.ts       JobServiceClient → JobEntity; tailLogs maps the stream
  grpc-job.mapper.ts
  grpc-job-stats.mapper.ts         JobStatsQuery → GetJobStatsRequest, the figures → JobStats
presentation/
  jobs.query-keys.ts                 key factories — import these, never inline a key
  jobs.queries.ts                    every read and write, as query/mutation options
  jobs-by-pipelines.queries.ts       the fan-out across pipelines, avoids N+1
  ui/Jobs.page.svelte, JobsHeader.svelte
  ui/JobDetails/                     one job: its header, its alerts, and its log beside its nodes
    JobHeader.svelte                       the id, the status, Details and Re-run, then JobFacts
    JobFacts.svelte                        the facts on one line, each with its icon
    JobDetailsPanel.svelte                 Details: one row for each group (Run, Source, Report)
    JobDetailsGroup.svelte                 a group of Details: its title, then its items on one line
    JobDetailsFact.svelte                  a fact of a group: its label and its value on one line
    JobRunFacts.svelte                     the group Run: status, duration, times, runner, labels
    JobAlerts.svelte                       the approval, the unfit runners, the invalid file, the
                                           neutral note of a job that a full queue dropped, or
                                           the error
    job-runner.state.svelte.ts              the name, the icon and the link of the runner of a job
    job-log-place.state.svelte.ts          the node of the log and the full screen, in the URL
    JobLogWorkspace/                       the split view: the list of the nodes (or its select under
                                           768 px), the handle, the viewer; the full screen
    NodePathNote.svelte                    the ports of a switch, where a failure went
    JobSourceFacts.svelte                  the group Source: repo, ref, SHA, PRs, author, fork,
                                           event, pipeline file, approval decision
    JobReportsBand.svelte                  the group Report: a chip for each report, its state, its retry
    JobApprovalBlock.svelte                Approve and run / Reject of a job from a fork
    InvalidFileAlert.svelte                the errors of an invalid pipeline file
    UnfitRunnersAlert.svelte                the online runners that cannot get the code of a waiting job,
                                           or send its files
    JobFiles/                              the files that the nodes keep: one row for each node that
                                           declares some, with its download (JobFilesRow)
    JobGraph/                              the read-only xyflow graph, its cards (a node, the whole job), its context
  ui/jobs-table/JobSource/           the Source cell, two lines: author and title, then SHA with
                                     the report icon, ref, PRs
  messages/jobs.messages.ts                every string — `lingui extract` cannot read `.svelte`
  messages/job-log.messages.ts             the strings of the log viewer and of the list of nodes
  messages/job-git.messages.ts             the strings of the Git context of a job
  presenters/job-source.presenter.ts     the ref, the event and the PR numbers of a commit
  presenters/job-report.presenter.ts     the row and the tone of a report, the no-report reason
  presenters/job-run-times.presenter.ts  runTimes: the times of a run, only the hour on the day of
                                         the creation
  presenters/job-status.presenter.ts     the label and the hint of a status (invalid file,
                                         waiting reason, approval, cancel reason)
  presenters/job-steps.presenter.ts      the steps of the page: the checkout, the runner lines,
                                         then the nodes
  messages/job-files.messages.ts           the strings of the files that the nodes keep
  presenters/job-files.presenter.ts      jobFilesRows: what the server kept of each node, or why not
  presenters/job-file.presenter.ts       `path:line:column` of a file error
  presenters/jobs-summary.presenter.ts   JobsSummary, summarizeJobs
  presenters/job-timeline.presenter.ts   segment geometry, pure and tested in node
  presenters/node-attempt.presenter.ts   attemptOf: the `Attempt N/M` of a node
  presenters/job-path.presenter.ts       jobPath: the state of each need, why a node was skipped,
                                         the error branches (the run rule of the runner)
  presenters/job-graph.presenter.ts      jobGraph: the nodes and edges of the graph, in the
                                         column layout of the editor
  presenters/ansi.presenter.ts           parseAnsiLine: the clean text and the styles of a line
  presenters/log-lines.presenter.ts      readLogLine, the error patterns, the search, `#L<line>`
  presenters/job-log-place.presenter.ts  the `node` and `fullscreen` parameters, old `nodes` links
  presenters/job-node-rows.presenter.ts  the duration and the timeline bar of each node
  ui/jobs-table/                     JobsTable + jobs-table.columns.ts + cells
  ui/jobs-log/
    tail-job-logs.state.svelte.ts          the stream of the whole job: lines by node, error counts
    log-display-settings.state.svelte.ts   the display settings, in `localStorage`
    JobLogViewer/                          the viewer: toolbar, CodeMirror, footer
      job-log-viewer.state.svelte.ts         the source, the search, the errors, the line link
      streamed-log-view.state.svelte.ts      owns the editor document + tail-follow
      log-editor.ts                          the CodeMirror theme, marks and gutters
      log-shortcuts.attachments.ts           `/`, `E`, `Shift+E`, `F`, `Escape`
```

## Routes & nav

| Mount | Path | Permission | Component |
|---|---|---|---|
| `project` | `pipelines/:pipelineId/jobs/:jobId` | `READ_JOB` | `JobDetailsPage` |

The job page has the share button of the top bar (`share: true`): it copies the URL with its
query and its hash.

No nav entry. The jobs **list** is not declared here: it is mounted by
[`pipeline`](../pipeline/AGENTS.md) at `project` → `pipelines/:pipelineId/jobs`, gated on
`LIST_JOBS_BY_PIPELINE`, via `PipelineJobsRoute`, because that page needs a Run action. If you
change `JobsPage`'s props, that is the call site to update. `pipeline` also gives the page a
`filter` (a `JobFilter`: branch, event, author login, pull request) and a `toolbar` snippet with
the controls of the filter, rendered under the header. A job with no commit matches no filter.
The empty list of a pipeline with no job has Run (`EmptyState`), for a person with `run_pipeline`: the owner of the route gives `onRun`. With a filter that matches no job, the empty list does not tell the user to run the pipeline, and has no Run.

One job needs nothing from `pipeline`, so its route lives here, with its full path. Its page
shows the crumbs `<pipeline name>` and "Jobs" of `pipeline`, because its path starts with their
paths. Its own crumb is `#` and the last 8 characters of the id (the rule of `shortJobId`), with
`Job #<full id>` in a tooltip.

## Rules that bite here

- **The reason of a failure has two places.** The page shows `job.error` in a box. The runner writes
  each failed attempt in the logs of its node (`scylla-runner: attempt <n> failed: <reason>`), so
  `run.error` is not mapped. A skipped node has no log: the viewer says why in place of the log.
- **Query keys come from `jobs.query-keys.ts`.** Four exist; three (`JOBS_QUERY_KEY`,
  `WORKSPACE_JOBS_QUERY_KEY`, `JOBS_QUERY_ROOT`) are exported publicly so other modules
  invalidate the *same* key this module queries, and `JOB_QUERY_KEY` (one job, read by the
  details page) stays internal. Never hand-write `['jobs', ...]`.
- `JOBS_QUERY_ROOT` is the prefix for "invalidate everything jobs-related" after a run;
  `JOBS_QUERY_KEY(pipelineId)` is exact. Pick deliberately.
- **`JobStatus`, `isActiveStatus` and `isFinishedStatus` are rules of the domain**, shared with
  `runners`: they are in `@shared/domain/structs/job-status.struct.ts`, and this barrel
  re-exports them. `JobEntity.status` is a `JobStatus`: the mapper gives `unknown` for an arm
  newer than this build. `summarizeJobs` is a presenter. Status logic goes there, not into a component.
- **Log tailing is a subscription to something outside the framework**, so it is a Svelte
  action / `*.state.svelte.ts` owner — `tail-job-logs.state.svelte.ts` — and never reactivity. It opens the
  stream and **closes it on teardown**; the same holds for `streamed-log-view.state.svelte.ts`, which
  drives a CodeMirror instance through `renderCodeMirror` (`@scylla/ui`).
- **The page reads one stream for the whole job.** `tailLogs(jobId)` with no node gives each line
  with its node. The tail reads each line once (`readLogLine`: the escape codes, the error
  patterns), files it under its node and counts the errors of each node. The list shows these
  counts, and a change of node is a filter, not a new stream. A flush reads 5000 lines at most
  each 150 ms, so a long finished log does not block the page.
- **Never re-seed the editor with the whole live log string.** Replacing the document
  (`changes: { from: 0, to: doc.length }`) resets the scroll offset and collapses the selection;
  at one flush per 150 ms the log appears to jump back to the top and nothing can be selected.
  `streamed-log-view.state.svelte.ts` appends the delta instead — that is the entire reason it exists.
  This is also why the CodeMirror mount is an attachment: the editor is an outside system, and a
  `value` prop would invite exactly the replacement above.
- **Never scroll that viewer to the bottom on every log change** either — same flush rate, and it
  steals the viewport from a user who scrolled up or is dragging a selection. The same file owns
  that decision.
- **The page fills the viewport, and only the log scrolls.** The viewer takes the height of its
  pane (`h-full`, the editor `absolute inset-0`). Do not give the editor a fixed height.
- Lists go through `DataTable` + pagination. Row keys are job ids, never indices.
- **The card of a job answers "did it pass, and if not, why?"** The status and its reason are alone
  on the top line, whole: the reason wraps in a card and stays on one line in a row. The ID is in
  the bottom line, with the creation and the duration. A status that is wider than its place ends
  with an ellipsis, in a row too, and its `title` holds the whole text.
- **`JobStatus` is also in the header of the page of a job** (`JobHeader`), out of a table row: a
  long reason wraps there, and the header grows. Keep it: a touch cannot open a tooltip.
- **`jobQueries.byPipeline` reads all the jobs of the pipeline, and the page cuts them**
  (`pageOf`). The server has no page numbers, so the repository reads the whole list anyway. The
  page size is not in the key: the height of the table area changes
  the page with no call. `page` decides only the poll: the first page polls always,
  another page only while a job of that page runs.
- **The duration is the second line of "Created"**, in a card on the same line. The table has no
  Duration column: its room goes to the status, whose long labels are whole at 1024 px. A job that
  has not started has no second line.
- **A count of the timeline shows only when it fits in its group** (a container query, by its number
  of digits). The tooltip and the name of the button always have it.
- **The actions of a row are View and a menu** (`JobActions`, on `RowActions`): Re-run or Cancel,
  then Delete. The menu has the name of the short ID: the first column shows a status, which does
  not name the job.
- **Re-run is on an ended job only** (`isFinishedStatus`), in the jobs table and in the job
  details header, and only with `CREATE_JOB` (`rerun_job` on the server, not `run_pipeline`).
  The new job runs the nodes and the inputs of the old job, not the pipeline as it is now. `jobMutations.rerun` refreshes the list and opens the
  new job. The action is disabled while the mutation is pending, so a double click makes one job.
  `jobMutations.rerunJob` does the same for a job of any project (the command bar): it refreshes
  each list of jobs and opens the new job in its project. `jobQueries.search` is the server search
  of the command bar (`SEARCH_JOBS_QUERY_KEY`): it keeps the old rows while the new text loads.
- **A node shows `Attempt N/M` only when it can retry and it started** (`attemptOf`: `M > 1` and
  `N > 0`), in its row of the list.
- **The details page is the one place a job's logs are read.** Everywhere a job is displayed —
  the jobs table's view action and timeline, the bars of the pipeline dashboard's history —
  links there through `scyllaNavigate.goToJobDetails(...)` from `@platform/context`, which is an
  object. The view of the log is in the URL, not in component state
  (`job-log-place.state.svelte.ts`), so a link or a shared URL opens the same view:
  `?node=<id>` (or `node=all` for the whole job), `?fullscreen=1`, and `#L<line>` for a line. An
  old link with `?nodes=a,b` opens the first of its nodes in the order of the list. A change of
  node drops the `#L` hash (it is a line of the other log); the full screen keeps it. Keep these
  parameters when you change the page: the share button of the top bar copies the URL as it is.
- **Details is dense.** Each group (Run, Source, Report) is one row: its title, then its facts
  one after the other, on more lines only when the width is not sufficient. A fact puts its label
  and its value on one line; a long value is cut, with the whole value in its `title`. A fact with
  no value is not shown. Under 640 px, each fact is on its own line. A new fact goes in a
  `JobDetailsFact` of its group.
- **The runner of a job shows with its icon**, in the facts and in the group Run of Details:
  `IdentityAvatar` at 16 px with `runnerProfile` of `apps` (the icon of an admin, else `bot` on
  `info`), never a generic server icon. The icon needs `READ_APP`, as the name: without it, the
  default icon.
- **One node at a time.** The list (or the graph, as the display settings say) selects one node,
  or the whole job; the viewer shows its lines. In the graph view (`JobGraphWorkspace`), the canvas
  and the side panel of the log share one frame, as in the editor of `pipeline`: the panel is right
  of the canvas, or under it in a narrow page. It opens on a click, or with a URL that has `node` or
  `#L<line>`, and closes with its button, `Escape` or a click on the empty canvas (the URL loses
  `node`). The start node is the whole job; the checkout and the runner are buttons on the canvas. The checkout and a skipped node are entries too:
  a skipped node shows why it did not run in place of its log.
- **The viewer writes the clean text in CodeMirror, and the styles as marks.** `parseAnsiLine`
  keeps the color codes (8 colors; 256 and true colors take the nearest of the 8), bold, dim,
  inverse and OSC 8 links, and removes the other codes. `\r` keeps the last state of a line, `\b`
  removes a character. The marks (colors, errors, search, the line of the link) are built for the
  visible lines only. With the ANSI colors off, the search and the errors still show.
- **An error line** matches an error pattern (`log-lines.presenter.ts`), or is red on `stderr`.
  `E` and `Shift+E` go from one to the next, as the buttons of the toolbar do. "Copy the errors"
  writes the clean text of these lines to the clipboard.
- **The shortcuts** (`/`, `E`, `Shift+E`, `F`, `Escape`) do nothing while the focus is in a field,
  a menu or a dialog, or with Ctrl, Cmd or Alt. Each one also has a labeled button.
- **The display settings** (ANSI, wrap, timestamps, line numbers, size, list or graph) are in
  `localStorage` under `scylla.job-log.display`, and the width of the list under
  `paneforge:scylla.job.log-split`, the size of the log panel of the graph under
  `paneforge:scylla.job.graph-log`. They are in the tracker registry.
- **The line numbers are links**, out of the tab order: CodeMirror hides its gutters from
  assistive technology. A plain click writes `#L<line>` in the URL and marks the line.
- **New strings go in `messages/jobs.messages.ts` (or `job-log.messages.ts` for the viewer), never
  inside a `.svelte`.** Extraction does not read components, so a message declared there vanishes
  from the catalogs without failing a gate.
- **This module never imports `pipeline`.** `pipeline` imports `jobs` (the keys, `loadJobsPage`,
  `jobsByPipelinesQueries`), and `pnpm depcruise:cycles` refuses the module cycle, also for a
  type. So the graph of a job has its own snapshot type (`JobNode`: id, kind, needs, the ports of
  a switch, the code of a step), its own proto mapping (`grpc-job.mapper.ts`) and its own column layout
  (`job-graph.presenter.ts`), with the rule of the editor: one column per stage, the targets of a
  switch in the order of its ports. The cards have the look of the detailed style of the editor:
  the icons, the colours and the line of code come from `node-kind.presenter.ts` of `@shared`, which
  the two use. When you change `PipelineNodeDetailed`, `MergeNode` or `StartNodeDetailed` of
  `pipeline`, change `JobGraphNode` and `JobStartNode` also.
- **The run gives its colour to a card of the graph** (`runLookOf`): green for a node that passed, red
  for a failed one, yellow for a running one, with a light that turns round it (`RunningBorder`) and
  an edge that moves. The card shows the state and the duration in the place of the kind. A node
  that did not run keeps the border of the editor. With reduced motion, nothing moves.
- **The path of a job follows the run rule of the runner** (`jobPath`). A need with no port opens
  when its node completed, a port of a switch when the switch chose it (`ports` of the run), `error`
  when a node that runs a step failed after its last attempt; a cancelled node opens nothing, and a
  node that has not ended leaves its needs `waiting`. A skipped node is `not-taken` when a closed
  port, or a need on a node not taken, closed its path, else `stopped` (another node failed): the
  list says "Not taken: the path did not reach it." or the text of a failure. There is no
  `NodeStatus` for it: the server says `SKIPPED` for both.
- **The graph is read-only and follows the same query as the list** (`jobQueries.byId`, the
  3-second poll), on the dots of the canvas of the editor. No drag, no link, no delete. Its nodes carry their size
  (`initialWidth`, `initialHeight`), so the view fits at the load, before xyflow measures them, and
  `keepFitted` (`@scylla/ui`) fits again at a resize until the user moves the view. Beside an open
  log, the view frames the node of the log and the nodes linked to it: the whole graph is too small. A node is a
  button: a click shows its log, and the node of the log has a ring. A job with no snapshot node
  shows no graph, and the list has no List / Graph switch.
- **`data-tour` attributes are anchors of the onboarding tour** (`job-details` on the job page). Keep them on the same
  element when you move markup. See [`features/onboarding`](../onboarding/AGENTS.md#anchors).

## The figures of the jobs (`GetJobStats`)

- **The success rate is completed / (completed + failed + orphaned).** A cancelled job does not
  count. No such job gives `null`, not 0 %. `successRateChange` gives the change in points.
- **`jobQueries.stats` and `jobQueries.newest` read a period when they run.** The caller gives a
  `PeriodScope`: `scope` goes in the key (the name of the period), `range()` gives the instants
  in `queryFn`. The instants of a preset move with the clock: in a key, they make a new cache
  entry for each render.
- **The keys are under `['jobs', 'workspace', id]`**, thus a run or a cancel that invalidates
  `JOBS_QUERY_ROOT` also refreshes the figures.
- **A group by origin has no id.** The domain does not ask for it, and the mapper drops it.
- The server needs the same permission as the jobs of the workspace: gate on
  `LIST_JOBS_BY_WORKSPACE`.

## The Git context of a job

- **The Git context only adds parts** (decision 19 of the Git integration): the branch, the commit
  and its author in the facts, the groups Source and Report in Details (only for a job with a
  commit), then the approval block or the invalid-file block at the place of the error box,
  between the header and the log.
- **The checkout is a step, not a node.** `stepsOf` puts it first in the timeline and the log
  list, with "built in". Its log lines have the node id `.checkout`, so `?node=.checkout` opens
  it. `job.nodeExecutions` stays the nodes of the pipeline: the lists and the dashboard read it.
- **The runner lines are a step too.** The hooks and the session of an SDK runner write on the node
  id `.runner`. The step "runner" comes after the checkout, with "built in", only when the log has
  a line on `.runner`. It has the span and the status of the job. `?node=.runner` always opens it.
- **`awaiting_approval` is a status of `@shared`**: neither active nor finished. "Approve and
  run" and "Reject" need `APPROVE_JOB`; a reader sees who can decide. The answer of the server
  replaces the job in the cache.
- **A failed job with `fileErrors` is an invalid pipeline file**: its own status label, and the
  errors with their place replace the reason of the failure.
- **A job keeps the labels of its pipeline** (`runnerLabels`, from the server at its creation).
  The group Run of Details shows them (`RunnerLabels` of `@shared/presentation/ui`). A
  pending job with `NO_AGENT_WITH_LABELS` names them in its status hint: no online runner has
  each of them.
- **A full queue drops the oldest waiting job** (`cancelReason` `QUEUE_FULL`): when more jobs of
  a pipeline wait for a runner than the limit of the instance, the server cancels the oldest one
  and deletes it 24 hours after its end. It is not a failure: its status hint gives the reason,
  and the job page shows a neutral note (`role="status"`) in place of "The job failed" and of
  the error of the server.
- **The reports come from `integrations`** (`vcsReportQueries.byJobs`), only for the jobs with a
  commit: no call for a job or a page with none. "Retry now" needs `UPDATE_JOB` (`retry_job_report`
  is in `jobs.edit`); "Fix the connection" opens the Integrations page with `VIEW_INTEGRATIONS`.
- **The group Report of Details follows the job.** It gives the status of the job as the
  `version` of the reports: at the end of the job, it reads them again at once, and keeps the old
  reports on the screen until the new read. Without the version, the poll stops at the end on a
  read from before the end, and the row stays "In progress" until a reload.
- **The files of a job come with the job** (`job.files`), only from `getById`: a list and the answer
  of an approval do not have them, so `decided` keeps the ones of the cache. The block is between
  the alerts and the log, for a person who can read the logs. Its rows come from the snapshot of the
  nodes (`keepsFiles`), so they are there from the first render and only their text changes. A node
  with nothing recorded, or with an outcome that this build does not know, gets its text from the
  state of its run. `off` and `fork` are facts of the job when it ran: one sentence for the block. An
  instance that stopped to keep files still gives `on`, with a limit of 0 and no last day: the row of a
  kept zip then has no download.
- **A download asks for a link, then the browser takes the file** (`jobMutations.downloadFiles`). The
  server gives the name of the file. With `ARTIFACT_GONE` (a text in `error-reasons.ts`), the job is
  read again, and the row tells why the zip went.
- **The Source column shows only when a job of the list has a commit**, on any page: a change of page
  does not add or remove a column, and does not turn the table into cards. The skeleton cannot know
  it before the data: `Jobs.page.svelte` remembers, for the session, the pipelines whose list had
  the column, and `jobSkeletonCard(withSource)` (beside the columns) gives the height and the width
  of the cards. The first list of a pipeline shows the skeleton with no Source.
- **The Status column of the jobs table takes the free width first**, up to 236 px: the longest
  labels are whole there. Then the columns with no size share the rest: the ID and the timeline, or
  Source when it shows. The sum of the `minSize` values is 664 px at most without Source, the
  width of the table in a window of 1024 px: a wider column takes its room from another one.
  With Source it is 776 px: below a window of 1136 px, the jobs are cards. Open point: from 1136
  to 1145 px, the last resize decides between the table and the cards, because the cards show a
  scroll bar and the table shows none.

## Before done

`pnpm typecheck && pnpm lint && pnpm depcruise && pnpm depcruise:cycles && pnpm i18n:collisions`
— all clean.
New strings: `pnpm extract && pnpm compile`.
