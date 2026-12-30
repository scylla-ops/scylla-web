# `features/dashboard` — agent guide

The workspace landing page: a grid of widgets that shows the jobs and the pipelines of a period.

**Layer** `features/` · **id** `dashboard` · **DI key** `dashboard` (`dashboardLayoutRepository`, `dashboardPreferences`, `attentionRepository`)

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts`.
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## Public API — `index.ts`

```typescript
dashboardQueries   list (the dashboards that the person can open, with their path)
type DashboardEntry
```

The search bar of the shell runs `dashboardQueries.list`, with `READ_WORKSPACE` in `enabled`.
**It only reads (`list`), and never creates the first dashboard**: a search must not write data,
and a member who cannot create a dashboard would get an error toast. Its key is under the key of
the set (`[...DASHBOARDS_QUERY_KEY, 'list']`), so an invalidation of the set reaches it. It starts
from the set of the page when the cache has it (`initialData`, the dashboards with a `version`
only). The changes that write the set in the cache (`keep`, `setMyDefault`, the first load that
creates) invalidate it. `path` is `dashboard` for the default dashboard of the person, else
`dashboards/<id>`. `createdBy` is the actor that created it: the bar
names the creator of a shared dashboard.

Never export a component from it: Rollup cannot drop a `.svelte` that a barrel re-exports, and
the import of a type would pull bits-ui into the chunk of the importer.

## Data contract

**This module owns two resources of DashboardService: the dashboards and the items of "Needs
you".**

- A dashboard is a name, a visibility (`private` or `workspace`), the team default mark, a
  `version`, its creator (`createdBy`), and an ordered list of `{ id, data, size, target? }`
  (`domain/structs/dashboard-layout.struct.ts`). `target` is the id of the runner or of the
  pipeline of a dedicated widget. It is optional, so the format stays schema version 1:
  `toWidgetList` keeps a text target, and `toWidgets` writes it only when it is set.
- `DashboardLayoutRepository` (port) has `list`, `create`, `update`, `remove` and
  `setTeamDefault`. `GrpcDashboardLayoutRepository` implements it. The widgets go in
  `widgets_json` with `schema_version` 1 (`grpc-dashboard.mapper.ts`). A widget list of another
  schema version reads as no widget. When you change the format, increase
  `WIDGETS_SCHEMA_VERSION` and read the old format too.
- **Each change sends the `version` that the page read.** The server refuses a stale version with
  `ABORTED`. The mutations then show "This dashboard changed in another tab or for another
  person" and read the dashboards again. Never retry the write with the new version: the change
  of the other person would be lost.
- `DashboardPreferences` stays in the browser (`LocalDashboardPreferences`): the default dashboard
  of the person (`dashboards-default:<workspace id>`), the last visit
  (`dashboards-visit:<workspace id>`), and the layouts of an older build
  (`dashboards:<workspace id>`).
- **First load of a workspace with no dashboard on the server:** the layouts of an older build go
  to the server, then the browser forgets them. With none, the page creates "Ops overview" with
  `TEMPLATES.bento`. When the person cannot create a dashboard, the page shows that layout and
  saves nothing.
- The default dashboard: the choice of the person, else the team default, else the first one.
- `AttentionRepository` reads `ListAttentionItems` (`attention.queries.ts`, each 30 s), for the
  scope of the panel. `since` is the last visit before this page load: the items after it are
  new.

The ViewModels of the page read, through public APIs only:

| From | Read |
|---|---|
| `@platform/context` | `contextStore` — the current workspace |
| `@platform/authz` | `can`, `Permission` — the Locked state of a widget |
| `features/workspace` | `workspaceQueries.mine` — the time zone of the current workspace (`createDashboardPeriod`) |
| `features/jobs` | `jobQueries.stats` (GetJobStats), `jobQueries.newest` (the live jobs, the job ends of the period), `successRate`, `successRateChange` |
| `features/pipeline` | `pipelineQueries.summaries` (ListPipelineSummaries; with `pipelineIds` for the Pipeline widget), `createRunPipeline` (Quick actions, Pipeline) |
| `features/jobs` (Pipeline) | `jobQueries.byPipeline` (ListPipelineJobs): the nodes of the newest job |
| `features/apps` | `appQueries.runners` (the runners, the picker), `appQueries.runnerStatsOf` (GetAgentStats), `appQueries.jobs` (the last jobs of one runner), `runnerProfile` (the icon of a runner in Runners and Activity) |
| `features/access` | `accessQueries.members` (with `LIST_WORKSPACE_MEMBERS`): the photo or the initials color of an actor of Activity (`activityLook`). A change with no actor shows Scylla with the Scylla head (`systemActorProfile` of `shared/`) |
| `features/user` | `userQueries.me`: the reader in Activity, as a solid avatar |

All these reads are `queryOptions` objects, so this module shares one cache entry per resource
with whoever else reads it.

## Layout

```
dashboard.module.ts                     routes, nav, the layout repository, the panel of the sidebar
index.ts                                public API
domain/structs/dashboard-layout.struct.ts   the set, the layout, the templates, their changes — tested
domain/repository/dashboard-layout.repository.ts   the port of the set
infrastructure/grpc-dashboard-layout.repository.ts  the dashboards on DashboardService
infrastructure/grpc-dashboard.mapper.ts     Dashboard ↔ the layout, `widgets_json`, the visibility
infrastructure/local-dashboard-preferences.ts   the default of the person, the last visit, the old layouts
infrastructure/grpc-attention.repository.ts + grpc-attention.mapper.ts   ListAttentionItems
domain/structs/attention.struct.ts          an item of Needs you, its kinds and its counts
infrastructure/stored-dashboards.mapper.ts  the JSON of the old layouts, the widget list — tested
infrastructure/grpc-runner-metrics.repository.ts  GetAgentMetrics: the CPU and the memory of one runner by hour
presentation/
  dashboard-layout.queries.ts           the query of the set, the mutations, the conflict message
  attention.queries.ts                  the items of Needs you, the last visit
  messages/editor.messages.ts           the strings of the edit mode, the dialogs and the drawer
  messages/catalog.messages.ts          the names of the kinds and of the data
  presenters/widget-catalog.presenter.ts   the kinds of the palette, the data, their sizes
  presenters/widget-resize.presenter.ts    the size under a resize drag — pure
  presenters/dashboard-paths.presenter.ts  `dashboard` or `dashboards/<id>`
  ui/dashboards.state.svelte.ts         the set and its changes (create, rename, default, delete)
  ui/dashboard-editor.state.svelte.ts   the edit mode: the draft, the undo, the selection, the drag
                                        (its place, its ghost, the keyboard)
  ui/widget-drag.attachments.ts         the pointer drag of the widgets (`dragWidgets`) and of the
                                        kinds of the palette (`dragKinds`): the place under the
                                        pointer, the flight into the slot, the pulse
  presenters/widget-drag.presenter.ts   the text of the live region of a drag
  ui/DashboardPanel/                    ViewPanel (dashboards, period, scope, Edit dashboard) and
                                        EditPanel (the palette, the changes, Cancel, Save layout).
                                        DashboardPanel draws the title row: one `h2` for the two
                                        modes, and the name of the edited dashboard below it
  ui/Dashboard/MobileBar.svelte         the controls of the page on a phone
  ui/DashboardEditor/                   DashboardWidget (data → component), EditableWidget (handles,
                                        toolbar, resize), AddWidgetDialog/, WidgetDrawer,
                                        NewDashboardDialog/, RenameDialog/ (each dialog in its
                                        folder, with its form and its test), previews and thumbnails
  messages/dashboard.messages.ts        every string on the page
  presenters/zoned-day.presenter.ts     days and midnights in an IANA zone — pure, node-tested
  presenters/period.presenter.ts        the periods, their instants and their bucket — pure, node-tested
  presenters/period-options.presenter.ts   the texts of the period picker
  presenters/job-figures.presenter.ts   rate, change, durations, bars and axis of the widgets — pure, tested
  presenters/widget-rows.presenter.ts   the rows of Right now, Needs you, Activity and Pipelines — pure, tested
  mappers/period-search.mapper.ts       the period ↔ the query string (`?period=7d`, `?from=…&to=…`)
  messages/widgets.messages.ts          every string of the widgets
  ui/dashboard-period.state.svelte.ts   the period of the page and the time zone of the workspace
  ui/Dashboard/Dashboard.page.svelte    the page
  ui/PeriodPicker/CustomPeriodForm.svelte   the form of a custom period
  ui/DashboardPanel/                    the panel of the second sidebar: dashboards, period, scope
  ui/dashboard-view.state.svelte.ts     what the page and the panel share: the period, the project
                                        (and `name`: the name of the open dashboard, for the top bar)
  presenters/view-figures.presenter.ts  capacity, ticks of 24 h, shares, counts — pure, node-tested
  messages/widgets-view.messages.ts     the strings of the widgets of the view mode
  ui/widgets/dashboard-widgets.state.svelte.ts   the queries of the widgets, with the period
  ui/widgets/<Name>Widget/              Sentence, Timeline (last 24 h), Right now, Needs you,
                                        Success rate, Runners, Pipelines, Runs, Run minutes,
                                        Run duration, Activity, Quick actions, Ranking, Heatmap,
                                        Runner, Pipeline (each new one with its state)
  presenters/ranking.presenter.ts       the rows of a ranking — pure, tested
  presenters/heatmap.presenter.ts       the days of the heatmap, the week grid, the levels — pure, tested
  presenters/runner-widget.presenter.ts  the slots, the load and the strip of one runner — pure, tested
  presenters/pipeline-widget.presenter.ts   the last run, the state and the nodes of one pipeline — pure, tested
  presenters/chart-data.presenter.ts    the values of each chart as a table — pure, tested
  messages/chart-data.messages.ts       the headers of these tables
  ui/DashboardEditor/TargetPicker.svelte    the runner or the pipeline of a dedicated widget
  ui/widgets/parts/                     WidgetBody (the states), BucketAxis, ChangeBadge, WidgetLink
                                        (a link, or plain text when it has no page), BarTip
  ui/widgets/widget-navigation.ts       the links of the widgets: a job, the jobs or the triggers of
                                        a pipeline, a runner, a project, the subject of an event
```

No `domain/`, no `infrastructure/` — correct for this module, do not add them.

## Routes & nav

| Mount | Path | Permission | Component |
|---|---|---|---|
| `workspace` | `dashboard` | `READ_WORKSPACE` | `Dashboard.page.svelte` (the default dashboard). `?newDashboard` opens the form of a new one: the search bar uses it |
| `workspace` | `dashboards/:dashboardId` | `READ_WORKSPACE` | `Dashboard.page.svelte` |

Sidebar: section `workspace`, order `10`, icon `LayoutDashboard`. The rail item `dashboard`
shows `DashboardPanel` (`shell.secondSidebarPanels`), not links. An unknown id opens
`/dashboard`.

The module gives the name of the open dashboard to the top bar
(`shell.secondSidebarPanelCrumbs`, `dashboardView.name`): it is the crumb after the root of the
trail, on a wide screen and on a phone. It shows only while the set of the dashboards is known
(`known`: the data of the query, which stays true after a failed refetch; `loaded` does not).
Before the first load the set is a placeholder ("Ops overview"), which is not a crumb: the trail
then shows the root alone, as a link. When the first load fails, or waits for the network, the set is
empty and `failure` is there: the page shows it in the place of the dashboard, the panel lists no
dashboard, and "Edit" is off until the set is known. The route crumb "Dashboard" does not show.

The two routes have the share button of the top bar. Its link is `dashboardView.shareUrl`:
`/<workspace>/dashboards/<id>` and the query string (the period), never `/dashboard`, which
opens the default dashboard of each person. The page gives its dashboard with
`dashboardView.show`. A private dashboard, or one that the server does not have, gives `null`:
no other person can open it, thus the button hides.

`READ_WORKSPACE` is intentionally the same gate as the projects list: the overview is a read
of the workspace, and it is where every org-level redirect lands. Do not tighten it to a
narrower permission without moving that redirect target too.

## Rules that bite here

- **Each role of the workspace opens this page, so a widget reads only what the role can read.**
  A widget that the role cannot read shows Locked and sends no request.
- **Never add a repository for the data of another module.** The layout repository holds only
  the layouts. If the dashboard needs a new figure, add the query to the module
  that *owns* the resource and export the options factory from its `index.ts`. A
  `pipelineRepository` call made from here would fork the query cache into two keys for one
  resource.
- That is why `pipelineQueries.byWorkspace` / `jobQueries.byWorkspace` live in `pipeline` /
  `jobs` even though the dashboard is their only consumer.
- Cross-feature aggregation belongs in a `*.state.svelte.ts`, derived with `$derived` — not in
  a store, not in an effect.

- **The page is a `WidgetGrid` of `@scylla/ui`.** The figures are `xs` widgets. A new widget is
  a `Widget` of a size, with a `WidgetState` while it has no data. `packages/ui/AGENTS.md`,
  "Widgets", gives the grid.
- **The days of the dashboard are the days of the workspace, not of the browser.**
  `createDashboardPeriod` reads the zone from `workspaceQueries.mine`. Until it loads, the days
  count in UTC, and the header does not name a zone. A zone that the browser does not know
  counts as UTC.
- **A query reads the instants of the period when it runs, not in its key.** Put
  `period` (and the zone) in the key, and call `rangeAt()` in `queryFn`. The instants of a preset
  move with the clock: in a key, they make a new cache entry for each render.
- **`periodRange` gives what `GetJobStats` needs**: `from`, `to` (`null` is now) and the bucket
  (`hour` for 24 h and for a custom day, `week` above 92 days, else `day`). Presets count whole
  days, today included, from midnight of the zone.
- **The period is in the URL**: `?period=24h|7d|30d`, or `?from=YYYY-MM-DD&to=YYYY-MM-DD` for
  custom days. The default (14 d) writes no parameter. A choice replaces the current history
  entry. A custom period of the URL that ends in the future or is longer than one year gives the
  default.
- **The widgets of a period get it from `createDashboardWidgets`.** `PeriodScope.scope` is
  `[period, zone]`, and `range()` calls `rangeAt()` when a query runs. Success rate and Run
  duration share one `GetJobStats` call (`compare: true`): one cache entry. Activity reads the
  job ends created in the period. Right now, Needs you and Pipelines show the state of now and
  do not read the period.
- **Needs you reads `ListAttentionItems`**: all the kinds (failed or orphaned job, approval,
  failed fire, missed time, offline runner), the open and the new counts, and the error of the
  node or of the job. A `PERMISSION_DENIED` shows Locked. The summary sentence counts the open
  items of the server.
- **A status is never a color alone, and never only at the end of the header**: a small card has no
  room there. `ProblemCount` gives an icon, the number and its word in the content of `xs` and `s`
  (Webhooks, Schedules). An offline runner has a ring in place of a full dot, and says "offline".
- **A row of a list is whole or absent.** `createFittingRows` (`parts/`) counts the rows that fit in
  the free height of the card (Capacity, Pipelines, Schedules, Right now). When rows stay out, the
  last line gives their number ("+3 more", `cut`): in Right now it leads to the nearest page that has
  these jobs (`moreJobsLink`), because the workspace has no list of its jobs.
- **The projects of Run minutes give the total of the month** (`monthRows`): the last row has the
  projects that have no row.
- **`TimeAxis` puts an hour on its place**, centered; the first and the last one stay inside. A row
  of labels with equal gaps is not on the scale of its chart.
- **A person of Activity `s` shows by the avatar only**: the line has the room for the action.
- **An empty widget adds its first item, for a person who can** (`WidgetBody` `emptyAction`, the
  links of `widget-navigation.ts`): Capacity gives "Add a runner" (`create_app`), Pipelines gives
  "New pipeline" in the project of the scope (`create_pipeline`), or "New project" with no scope
  (`create_project`). Without the right, no button.
- **The list of dashboards has a "+" on its title**, as "New dashboard" at its end. A mouse sees it
  on hover and on focus.
- The lists of Quick actions show a skeleton or a compact error with a retry until their query has
  data: "No pipelines yet" is only for a list that loaded.
- Activity is partial: the job ends only (no G1). Quick actions has no "Fire a trigger" (C1)
  and no "Add a secret" (a secret belongs to a project).
- **The page has no header.** The Figma page "Dashboard" (`695:13437`, frame `1524:6327`) puts
  the list of dashboards, the period, the time zone and the scope in the second sidebar. The
  module gives `DashboardPanel` in `shell.secondSidebarPanels` for the rail item `dashboard`.
  The title of the panel is in a row of 68 px (`h-17`), with its center on the line of the top
  bar. The start of the edit mode changes its text and does not move it: the name of the edited
  dashboard is out of the flow, below it.
- **The page and the panel share one period.** The page creates it and attaches it to
  `dashboardView`; the panel reads it there. Never create a second `createDashboardPeriod`: it
  would not see the writes of the other one.
- **The scope is one project or all.** `GetJobStats` gets `projectIds`. The other widgets keep
  the pipelines and the jobs of the project (by `PipelineSummary.projectId`).
- **Sentence says "All clear." only from three good reads**: the summaries, the live jobs and the
  items of Needs you. One of them with no data, or a refresh that fails while no item is open, shows
  the error: "All clear." does not come from old data. Its Retry reads again each one in error. The refusal of the items
  (`attentionLocked`) shows Locked with no permission name.
- **Each other widget keeps its data when a refresh fails**: its `error` is `isLoadFailed(query)`,
  never `query.isError` (`widgets/__test__/widget-refresh.test.ts`). One exception: a widget that would
  say that all is clear, or that nothing runs, from old data shows the error (Needs you, "Most
  failures" of Ranking, Right now): `isLoadFailed(query) || (query.isError && clear)`.
- **Each widget takes `size`.** The default layout of the design: Sentence `l`, Timeline `m`,
  Right now `m`, Needs you `l`, Success rate `s`, Runners `s`, Pipelines `m`, Runs `m`, then four
  `xs` (Run minutes, Run duration, Right now, Runners). An `xs` widget with its own title in the
  content sets `bare`. A title that a phone would cut in `xs` has a `shortTitle` (one word).
- **A widget that the user cannot read shows Locked.** Success rate, Run duration, Right now
  and Activity need `LIST_JOBS_BY_WORKSPACE`, Pipelines needs `LIST_PIPELINES_BY_WORKSPACE`,
  Needs you needs both. The server gives `GetJobStats` and `ListPipelineSummaries` with the same
  role as these lists.
- **Ranking reads `GetJobStats` by pipeline** (`groupOrder` `p50-duration` or `failed`, 10
  groups, `compare`), for the period and the scope. "Most failures" counts the failed and the
  orphaned jobs; a pipeline with none is not in the list. Up is bad for both.
- **Heatmap reads `GetJobStats` with buckets of one hour**, and adds them by weekday and hour of
  the zone of the workspace (`weekGrid`). The server refuses more than 1000 buckets, so the grid
  counts the days of the period, at least the last 7 and at most the last 41
  (`heatmapRange`). Its key is `['heatmap', period, zone]`.
- **Runner** reads the runner in `appQueries.runners`, `GetAgentStats` for the UTC days of the
  period, its last jobs, its running jobs in `live`, and `GetAgentMetrics` for 24 hours. It shows
  Locked when the list of the runners does not run (`canReadRunners`). With no `READ_APP_STATS`,
  its figures show an em dash.
- **Pipeline** reads `ListPipelineSummaries` with `pipelineIds: [target]`, `GetJobStats` with
  `pipelineIds` for the runs of the period, and the newest job for its nodes. It needs
  `LIST_PIPELINES_BY_WORKSPACE` (Locked). "Run" shows with `RUN_PIPELINE` only.
- **A bar of Success rate (`DayBars`) and of the load of Runner (`LoadBars`) is a gauge.** Each bar
  has a track of the full height (`bg-muted/70`), and the value fills it from the bottom. A day
  bar fills against the highest day (`dayBars`); a load bar fills against 100 % (`loadFill`), at
  least 2 % above 0. A bucket with no run, or an hour with no sample, shows a dashed track and no
  fill: it is not a real 0 %. The tooltip of a day with no run says "No run". The figure of a load
  is `loadText`: the percent of the language of the UI ("45%", "45 %" in French).
- **A chart has a table of its values.** A new widget with a chart gives `data` to `Widget`, from
  `chart-data.presenter.ts`, in the sizes that draw the chart. Runner has its own header, so it puts
  a `ChartDataButton` there. Timeline needs no table: each of its marks is a `JobRunMark` with a name.
- **The legends of Success rate and of Last 24 hours use the same words**: the outcomes of all
  the jobs, in the plural ("Completed", "completed"; "Terminés", "terminés"). The context `legend`
  separates them from the outcome of one job (context `one job`).
- **A mark of a strip of runs opens its job**, as on the pipelines list: Pipelines (`s`, `m`,
  `l` and the sheet), Pipeline (each size), the recent jobs of Runner and the ticks of Last 24
  hours. Each mark is a `JobRunMark` of `@shared/presentation/ui`, with a `RunMark` of
  `widget-rows.presenter.ts` (`runMark`, `recentRuns`, `jobMarks`), and `jobMarkLink` gives its
  `href` and the click that sets the project first. Never draw a mark with no click for a job:
  use `JobRunMark`. A `RunMark` keeps the `cancelReason` of its job: the tooltip tells a job
  that a full queue dropped.
- **A skipped fire of Schedules is not a problem** (`FireState` `skipped`): a job of the trigger
  still waited for a runner, and the fire made no job. Its dot is muted, and the row gives the
  reason with `skipReasonText` of `features/triggers`. The event `pipeline.queue_full` of
  Activity opens the jobs of its pipeline.
- **What looks clickable opens a page, with a real link.** A name, a count or a bar of a widget
  is an `<a href>` (`WidgetLink`, `JobRunMark` with `href`, `BarTip` with `href`, `Button` with
  `href`), so a middle click opens a new tab. Its `data-hint` tells what a click opens. The URLs come
  from `scyllaHref` of `@platform/context`, through `widget-navigation.ts`. A link into a project
  sets the project and the pipeline of the store on a plain click (`enterPlace`), as
  `scyllaNavigate` does. With no page (a job of a pipeline that the dashboard does not know, the
  triggers without `MANAGE_TRIGGERS`), the text shows with no link and no hover.
- **The targets:** a job (Right now, Needs you, Sentence, Runner, Pipeline, the fires of
  Schedules, the ticks of Last 24 hours); with a node, the logs of that node (the stages of
  Pipeline); the jobs of a pipeline (Pipelines, Ranking, Pipeline, the most failures of Success
  rate, the slowest of Run duration); the triggers of a pipeline (Schedules, a fire of Needs
  you, a webhook trigger of Webhooks); a runner (Runners, Runner, Needs you); the runners (the count
  of Runners and of Sentence); a project (the projects of Run minutes); the Integrations page (a
  connection of Webhooks); the subject of an event of Activity (`activityLink`: an event names
  its pipeline, so the dashboard finds the one pipeline of that name in the project).
- **A bar of one day or one week opens the dashboard on that period** (`bucketHref` of the
  period: `?from=…&to=…`): the bars of Success rate and of Runs, and the peak of Runs. A bar of
  one hour has no link: a custom period has whole days. The jobs list has no filter of its URL
  and the workspace has no list of its jobs: the bars cannot open a list of jobs.
- **The success rate is completed / (completed + failed + orphaned).** The cancelled jobs show
  apart. Its change is in points; the change of a duration is in percent, and down is good.

## Edit mode

The Figma page "Dashboard" (`695:13437`) draws it: frames `1525:6879` (edit), `1526:7446` (add
a widget), `1527:8165` (widget data), `1529:8782` (layouts), `1529:9001` (new layout).

- **"Edit dashboard" starts a draft** (`dashboardEditor`). Each change goes to the draft and to
  its undo list. "Save layout" stores the draft in the set; "Cancel" drops it. The page and the
  panel read the same module state. After "Discard and leave", the draft goes only when the
  address changes: "Accept" of an invitation leaves after the answer of the server, and a refusal keeps
  the page with its draft. A draft ends with its workspace: the first dashboard of each
  workspace has the same id.
- **The palette replaces the panel.** A kind with data opens "Add a widget", or drags onto the
  grid. A kind with no data shows "soon". Each kind has data now.
- **The Pipeline widget tells the job that runs or waits now** (`liveRunOf`, with the state of
  the server: running, pending, waiting for approval), else the last run that ended. Its icon and
  its color come from `pipelineTone`: a pipeline with a job that waits is `queued`, not `running`.
- **A dedicated widget (`DATA[data].target`) shows one runner or one pipeline.** "Add a widget"
  and the drawer show `TargetPicker`. "Add a widget" takes the first choice when the user picks
  none. A widget that a drag of the palette adds has no target: it asks for one. A target that
  the list does not have any more shows "This runner is gone" or "This pipeline is gone".
- **A widget in the grid** has Remove (top left), a handle to drag it (top), a corner to resize
  it, and a toolbar when selected: the sizes, Data (the drawer), Duplicate, Delete. A drag shows
  "Drop here" where the widget lands; the grid packs the rest (`grid-flow-row-dense`).
- **The drag of a widget and of a kind is the one of `@scylla/ui/dnd`** (`widget-drag.attachments.ts`),
  as on the projects page. The widget lifts and follows the pointer; "Drop here" has the size of
  the widget, and the other widgets slide out of its way (`reflow`). The place comes from the
  pointer over the cells of the layout without the dragged widget (`placedIndexAt`), and a new
  place waits 120 ms under the pointer, so the grid does not swing. A drop flies the widget into
  "Drop here", then it pulses. Escape, a drop out of the grid or at its own place sends it back
  with no change; a kind goes back into the palette. The keyboard: Space on the handle lifts the
  widget, the arrow keys move it one place, Space drops it, Escape gives it back; a live region
  says each place. The resize corner does not change.
- **A widget shows only the sizes of `DATA[data].sizes`.** The toolbar and the dialogs disable
  the others. A stored size that the widget cannot show becomes its first size.
- **A new dashboard** starts from a template (Calm, Bento, Blank) or a copy of the open one,
  and opens in the edit mode.
- **On a phone, the shell hides the panel.** `MobileBar` (under 768 px) gives the dashboard, the
  period and Edit; in the edit mode, Cancel, the changes, Save layout and a floating "Add
  widget". The design draws bottom sheets for the dialogs: they are centred dialogs today.
- **Not done yet:** "See all" of a ranking, the labels of a runner (the server has none: the
  widget shows the facts of the host), "up since restart" of a runner (no data: the large size
  shows the p95), a heatmap of the failures, sharing a dashboard (the section "Shared", "Who can see it"), a period or a
  scope for one widget, the filters, the thresholds, and the keyboard shortcuts.

## Before done

`pnpm typecheck && pnpm test && pnpm lint && pnpm depcruise && pnpm depcruise:cycles &&
pnpm i18n:collisions` — all clean.
New strings: add them to `dashboard.messages.ts` (never inside a `.svelte`), then
`pnpm extract && pnpm compile`.
