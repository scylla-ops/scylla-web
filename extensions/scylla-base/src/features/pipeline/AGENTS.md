# `features/pipeline` — agent guide

Pipelines: their definition, their editor, and the metadata the overviews read.

**Layer** `features/` · **id** `pipeline` · **DI keys** `pipelineRepository`, `nodeTemplateRepository`, `fragmentRepository`, `savePipeline`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts`.
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## Public API — `index.ts`

```typescript
type PipelineEntity
type PipelineMetadata, PipelineNodeEntity, PipelineIdentity
PIPELINES_QUERY_KEY, WORKSPACE_PIPELINES_QUERY_KEY, PIPELINES_QUERY_ROOT
CREATE_PIPELINE_MUTATION_KEY, RUN_PIPELINE_MUTATION_KEY   // onboarding follows these writes
pipelineQueries                // Query options factories
type PipelineSummary, PipelineSummaryList, PipelineHealth, PipelineSummaryOrder,
     PipelineTriggerKind, RecentRun    // ListPipelineSummaries, for the dashboard
recentSuccessRate              // completed / (completed + failed) of the recent jobs
asPipelineFeed                 // a page of metadata → the list, and whether it is partial
fragmentQueries, fragmentMutations, versionFromContent, pendingUpstream, ...  // the library
loadFragmentNodes, loadFragmentParameters  // loaders: the graph brings the editor and Svelte Flow
pipelinePoints, type PipelineStartContext, type PipelineStartPanelContext
                               // the zones of the start node: its badge and the body of its panel
gitEventsState, createGitEvents, type GitEvents, GitEventsDialog, GitEventsNote
                               // the opt-in of an admin for the Git events of a Scylla pipeline
                               // in a project of files: every page that shows the Git triggers
```

Never add: `pipeline.module.ts`, pages — the module registry imports `.module.ts` by path,
not through the barrel.

## Data contract

`PipelineRepository` — `domain/repository/pipeline.repository.ts`:

| Method | Returns |
|---|---|
| `getMetadataByProjectId(...)` | paginated `PipelineMetadata`, each with its `origin` |
| `getMetadataByWorkspaceId(...)` | paginated `PipelineMetadata`, each with its `origin` |
| `getSummaries(query)` | `PipelineSummaryList`: one page of `ListPipelineSummaries`, with the counts of all the pages. `pipelineIds` and `projectIds` limit the page to these pipelines or projects; `allPages` reads each page |
| `getById(id)` | `PipelineEntity` (full, with nodes) |
| `getWithLayout(id)` | `PipelineWithLayout`: the entity, the places of its nodes and its `origin` |
| `saveLayout(id, layout)` | `void`: the places only, with no new version of the pipeline |
| `create(pipeline, layout?)` | `string`: the id of the new pipeline. The runner labels of the pipeline go with it (`agent`) |
| `edit(id, nodes, name?, layout?)` | `PipelineEntity` |
| `setRunnerLabels(id, labels)` | `PipelineEntity`: the runner labels only, with a new version. The nodes stay |
| `deleteById(id)` | `void` |
| `run(id, ref?)` | `PipelineRun`. A `CommitRef` (branch, tag or SHA) of the linked repository; none: an editor pipeline runs with no commit, a file pipeline at the head of the default branch |
| `getFile(id, ref?)` | `PipelineFile`: the file of a file pipeline at the ref (none: the default branch), its nodes, its rules of `on`, its checkout, the labels of its key `agent` and its errors |
| `exportFile(id, format)` | `PipelineFileExport`: the saved version as a file of the repository, and its path |
| `listFileKeys(projectId)` | `PipelineFileKey[]`: the key and the path of each pipeline file of the default branch (`ListPipelineFiles`, in the cell of `pipelines.view`) |
| `setGitEvents(id, allowed)` | `PipelineOrigin`: the new origin of an editor pipeline, with `gitEventsAllowedAt` (`SetPipelineGitEvents`, a workspace admin) |

`NodeTemplateRepository` — `domain/repository/node-template.repository.ts`:

| Method | Returns |
|---|---|
| `list()` | `NodeTemplateEntity[]` — the ready-made nodes of the editor's palette |

`DefaultNodeTemplateRepository` serves `BUILT_IN_NODE_TEMPLATES` today. When the backend
serves templates, a gRPC implementation replaces it in `pipeline.module.ts`; the palette and
`nodeTemplateQueries.list()` do not change. Its key, `NODE_TEMPLATES_QUERY_KEY`, is a root of
its own: an invalidation of a pipeline key never refetches it. A template's `name` is shown as
is (a tool name such as `npm ci`), and its `icon` is a hint: an unknown hint falls back to the
kind's icon. A node that runs exactly the code of a template (the same script, or the same
command and arguments; its env, folder and shell do not count) shows the template's icon on its
node and in the inspector (`templateFor`, `presenters/catalog.presenter.ts`).

`FragmentRepository` — `domain/repository/fragment.repository.ts`, the library of the workspace:

| Method | Returns |
|---|---|
| `list(workspaceId)` | `FragmentEntity[]`, each with its versions, the favorite of the reader and its usages |
| `getById(workspaceId, id)` | `FragmentEntity` |
| `create(input)` | `FragmentEntity` at version 1. A name taken in the workspace is `ALREADY_EXISTS` |
| `publishVersion(input)` | `FragmentEntity` with one more version |
| `setFavorite(id, favorite)` | `void` |
| `delete(id)` | `void`. The pipelines that link it keep its nodes: their blocks name a fragment that is no longer in the library |
| `linksOf(pipelineId)` | `FragmentLink[]`: the blocks of the pipeline, read with the pipeline. They are saved with its nodes: `PipelineRepository.edit(…, links)` |
| `addFromMarketplace(input)` | `FragmentEntity`: a package of the marketplace, linked or forked |
| `acceptUpstream(id, version)` / `skipUpstream(id, version)` | `FragmentEntity`: a linked fragment takes or leaves a version of its publisher |
| `dismissUpstream(id)` | `FragmentEntity`: a fork stops showing the release of its publisher |
| `detachAsFork(id)` | `FragmentEntity`: a linked fragment becomes a fork of the workspace |
| `publishToMarketplace(input)` | `FragmentEntity` public, under `@workspace/name` |
| `deprecateVersion(id, version)` | `FragmentEntity`. A fragment that is not public is a `ScyllaError` |

`DefaultFragmentRepository` calls `FragmentService` of the core. A fragment of a package keeps
its origin in the core (`FragmentOrigin`): the repository reads the package on the marketplace
(`marketplaceTransport`, no token) to give `source.upstream`, and sends the content of a version
that the workspace takes (`AcceptOriginVersion`): the core never calls the marketplace.
`publication` comes from `ListPublications`, only when the marketplace is the server of the
session (`marketplaceIsLocal`). A marketplace that does not answer leaves the library as the core
gives it.

**`PipelineMetadata` vs `PipelineEntity` is the split that matters**: lists fetch metadata (no
nodes), the editor fetches the entity. Do not make a list page call `getById`.

Reach a repository with `getModuleDomain<typeof PipelineModule.domain>('pipeline')`, in
`pipeline.queries.ts` only.

## Layout

```
pipeline.module.ts                           the routes + DI wiring (private; registry only)
index.ts                                     public API
presentation/pipeline.points.ts              pipelinePoints: the zones of the start node (startBadge,
                                             startPanel) that another module fills
domain/
  entities/pipeline.entity.ts                PipelineEntity, PipelineIdentity, PipelineMetadata, the
                                             root of its nodes: newPipeline (blank, or from a starter),
                                             pipelineIssue (can it be saved), nodeIssues (the issue of
                                             each node in its pipeline), repeatedNodeIds, and the
                                             graph of the nodes: addNode, updateNode, renameNode,
                                             renamePort, dropPort, removeNode, moveNode,
                                             setDependencies, dependentsOf, dependencyCandidates,
                                             outputCandidates, nodeDepths, nodesBefore, waitsFor,
                                             uniqueNodeId, hasRepeats, hasConditionalNodes (what the
                                             export refuses) (pure, tested)
  entities/pipeline-node.entity.ts           PipelineNodeEntity (exec, script, switch, merge),
                                             Dependency, NodeDefinition, Shell, EnvEntry, the switch
                                             (SwitchCase, SwitchRule, Operand, SwitchTest): runsStep,
                                             portsOf, definitionOf, nodeRunIssue, switchIssue,
                                             needIssue, nodeIssue, blankDefinition, blankCase,
                                             blankRule, blankOperand, withDefinition,
                                             withDependencies, withoutDependency, withRenamedReference
  entities/node-template.entity.ts           NodeTemplateEntity: a ready-made node of the palette
  entities/fragment.entity.ts                FragmentEntity, FragmentVersion, FragmentParameter,
                                             FragmentLink: the versions (proposedVersion,
                                             canPublishVersion), the parameters (detectParameters,
                                             missingParameters, carryValues), instantiate (pure, tested)
  structs/node-id.struct.ts                  NodeId: the id rule of the server (nodeIdIssue, toNodeId)
  structs/artifact-path.struct.ts            artifactPathIssue, artifactPathIssues, MAX_ARTIFACT_PATHS:
                                             the rule of the server for the files that a node keeps
  structs/port-name.struct.ts                PortName, ERROR_PORT: the rule of NodeId, with no trim
  structs/pipeline-name.struct.ts            PipelineNameIssue, pipelineNameIssue
  structs/pipeline-layout.struct.ts          NodePlace, PipelineLayout, the limits of the server, mergeLayouts
  structs/pipeline-summary.struct.ts         PipelineSummary (the server computes it), PipelineSummaryQuery,
                                             recentSuccessRate
  structs/pipeline-file-format.struct.ts     PipelineFileFormat (toml, yaml, json), PIPELINE_FILE_FORMATS
  structs/pipeline-file.struct.ts            PipelineFile, FileError, FileRules, CheckoutSettings,
                                             blockingErrors (a warning keeps a file valid)
  structs/commit-ref.struct.ts               CommitRef (branch, tag, SHA), commitShaIssue (7 to 40 hex)
  structs/pipeline-starter.struct.ts         PipelineStarterId, PIPELINE_STARTERS (the pipelines of the
                                             common cases: tests at each push, Docker image, deploy),
                                             starterIdOf (the parameter of the URL)
  structs/pipeline-key.struct.ts             PipelineFileKey, pipelineKey (the key rule of the server),
                                             fileWithKeyOf (the file that has the key of a name),
                                             fileKeyOf (the key of a path)
  use-cases/save-pipeline.use-case.ts        SavePipelineUseCase: the rules of the server, then create or
                                             edit; SavedPipeline (the id, the detached blocks)
  repository/pipeline.repository.ts
  repository/node-template.repository.ts
  repository/fragment.repository.ts
infrastructure/
  default-pipeline.repository.ts             PipelineServiceClient → PipelineEntity
  default-node-template.repository.ts        BUILT_IN_NODE_TEMPLATES
  default-fragment.repository.ts             FragmentService, and the marketplace for the origins
  grpc-fragment.mapper.ts                    fragments, versions, links, origins (sourceOf), publications,
                                             versionFromContent (the content of a package version)
  grpc-pipeline.mapper.ts                    also originOf: the source, the file and its state
  grpc-pipeline-file.mapper.ts               PipelineFile ↔ the proto, refToProto
  grpc-pipeline-summary.mapper.ts            ListPipelineSummaries → PipelineSummaryList, healthOf
presentation/
  pipeline.commands.ts                       create (blank and from each starter), jobs and edit, for
                                             the search bar
  pipeline.queries.ts                        TanStack Query options factories (`ofProjects`: the
                                             pipelines of a batch of project cards, in one call)
  fragment.queries.ts                        the library: fragmentQueries, fragmentMutations,
                                             (the links go with pipelineMutations.update)
  pipeline.query-keys.ts                     Query key factories (exported publicly)
  messages/                                  pipeline, blueprint, scripting, node, export, file, run,
                                             git-events, starter (.messages.ts)
  presenters/                                domain data → what a view shows (plain TS, tested)
    node-summary.presenter.ts                summarize (what a node shows), nodePreview, envCounts
    node-issue.presenter.ts                  the text of what stops a node (nodeIdIssueText, nodeIssueText)
    switch-form.presenter.ts                 the tests in two groups, the kinds of a value
    node-list.presenter.ts                   the rows, stages and links of the node list
    catalog.presenter.ts                     blank nodes, template entries, search, groups, templateFor
    blueprint-layout.presenter.ts            the position of each node: one column per stage (the
                                             targets of a switch in the order of its ports), positionAfter
    blueprint-geometry.presenter.ts          the sizes, anchors and footprints of the nodes, linkDropPoint
    pipeline-issue.presenter.ts              the text of what stops a save (pipelineIssueText,
                                             pipelineKeyTakenText)
    git-events.presenter.ts                  gitEventsState: does the pipeline need the opt-in, and has it
    pipeline-feed.presenter.ts               asPipelineFeed
    project-card.presenter.ts                the pipelines of one project card: its rows (status,
                                             branch, cancel reason, time), the others, the failing
                                             ones, its footer
    pipeline-file.presenter.ts               a file pipeline: the rows of `on` and of the checkout,
                                             the place of an error, the note of a row of the list
                                             (originNote: a badge, its full text in a tooltip),
                                             the notice of its page (fileNotice)
    node-details.presenter.ts                each field of a node as text, for a read-only node
                                             (the code, the rows, the env, the cases of a switch)
    pipeline-history.presenter.ts            the bars of a row of the list (historyBars, barCapacity),
                                             the figures of its stats card (historyStats)
    ref-options.presenter.ts                 the rows of a branch or tag picker, and of the Run dialog
    job-filter.presenter.ts                  the rows of the branch filter, the names of the events
    fragment.presenter.ts                    a block (blockSummary, firstProposal), the search, the
                                             tags and the order of the library
    pipeline-starter.presenter.ts            the icon, the title and the text of each starter
                                             (STARTER_VIEWS) and of the blank pipeline
  mappers/                                   a view format ↔ the domain, both ways (plain TS, tested)
    pipeline-document.mapper.ts              the JSON text of the editor ↔ the nodes (toDocument writes it)
    blueprint-flow.mapper.ts                 the nodes ↔ the nodes and edges of xyflow; placesOf
    env-row.mapper.ts                        an env entry ↔ a row of the environment form
    commit-ref.mapper.ts                     a CommitRef ↔ the value of a row of a picker
  ui/                                        Svelte only
    run-pipeline.state.svelte.ts             the Run action, shared by the dashboard and the jobs page
    ProjectCardPipelines/                    the parts of a project card (zones of `project`): the
                                             failing badge, the rows with Run, the last job, and
                                             their state (one query for the batch of the card)
    GitEvents/                               the opt-in of the Git events: git-events.state.svelte.ts
                                             (createGitEvents), GitEventsDialog (the warning, or the
                                             confirm of a revoke), GitEventsNote (the state, Allow or Revoke)
    RunPipelineDialog/                       the commit to run, for a project with a linked repository
                                             (run-request.state: dialog or direct run; run-target.state:
                                             the picked ref or the typed SHA)
    PipelineJobs/                            the jobs page of a pipeline: JobsPage + the Run action +
                                             the filters (and its test)
    JobFilters/                              branch, event, author, PR (job-filters.state.svelte.ts)
    file/FilePipeline/                       the page of a file pipeline: the editor page, read only
                                             (file-pipeline.state.svelte.ts, the header with the
                                             branch picker, the notice, the locked panel, the text).
                                             FilePanel: FileSettings (the file), FileNodePanel
                                             (one node, with FileNodeConditions) or StartPanel
    dashboard/
      DashboardPipeline/                     the page, its header, pipeline-dashboard.state.svelte.ts,
                                             StarterCards (the starters in the empty list)
      PipelineTable/                         the table, pipeline-table.columns.ts, bar-capacity.state.svelte.ts,
                                             and the cells only it renders (PipelineActions: Run and the
                                             menu of the row, PipelineChart, PipelineStatus,
                                             PipelineStatsCard). Each bar of
                                             PipelineChart is a JobRunMark of `@shared/presentation/ui`
    editor/
      PipelineEditor.svelte
      PipelineCreation/                      the create page: pipeline-creation.state.svelte.ts (the
                                             starter of `?starter=`, its draft, the question before it
                                             replaces changes, the page after Create)
      PipelineUpdate/                        the edit page (and its test)
      pipeline-key-check.state.svelte.ts     createPipelineKeyCheck: the file that has the key of a name,
                                             in a project of files
      pipeline-document.state.svelte.ts      the document of both tabs: script text, baseline, dirty
                                             check, the issue that stops the save; MissingDocument
      unsaved-changes.state.svelte.ts        createUnsavedChanges: the document, the links and a typed
                                             name; the version that a save sends
      fragment-links.state.svelte.ts         the links of the edited pipeline, and their dirty check
      PipelineEditorHeader/                  the header, with the name field, the runner labels
                                             (PipelineLabelsButton), Export, and the starters of a
                                             new pipeline (StarterMenu)
      ExportPipelineDialog/                  the export as a file: one tab per format, copy, download
                                             (export-pipeline.state.svelte.ts)
      controls/                              what the tabs share: PaletteSearchField and
                                             code-editor.effect.svelte.ts (CodeMirror ↔ a string)
      node/                                  the fields of one node, for every view that edits a node
        node-draft.state.svelte.ts           createNodeDraft: the draft of a node, applied at each edit
        switch-draft.state.svelte.ts         createSwitchDraft: the cases of a switch in the draft,
                                             PortChange (a port that an edit renamed or removed)
        NodeIdField, NodeKindPicker, NodeScriptField, NodeCommandFields, NodeWorkingDirField,
        NodeTimeoutRetriesFields, NodeEnvFields, NodeErrorOutputField
                                             one field (or one group of fields) each, on a NodeDraft
        NodeArtifactsField/                  the files that a node keeps (and its test, its fixture)
        NodeSwitchFields/                    the form of a switch: SwitchCase, SwitchRule,
                                             SwitchOperand, PortNameField (and its test, its fixture)
      scripting/                             the scripting tab: the nodes one by one, or the full document
        PipelineScripting/                   the two views as tabs (and its test, its fixture)
        pipeline-scripting.state.svelte.ts   ViewModel: mode, add/remove/rename, deps, moveNode
        node-panes.state.svelte.ts           the open nodes: one or two panes, their tabs, the focus
        node-drafts.state.svelte.ts          one NodeDraft per node, shared by its panes and its properties
        NodesView/                           the list, the panes, the properties of the focused node
                                             (nodes-view.state.svelte.ts: which side panels are open)
        NodeList/                            the list (NodeList, NodeListRow), and the drag of a node
                                             onto its dependency (node-drag.*)
        NodePane/                            the tabs of a pane and the editor of its node
        NodeProperties/                      id, kind, folder, dependencies, environment of a node
        DocumentView.svelte                  the JSON text, with Copy all
      blueprint/                             the visual editor, one folder per responsibility
        PipelineBlueprint.svelte             wires the graph, the canvas, the side panel, the drag
        blueprint.state.svelte.ts            graph ViewModel: nodes, edges, inspected node, add/insert/rename
        node-places.state.svelte.ts          where the places go: at once for a saved node, with the save for a new one
        editor-library.state.svelte.ts       the library as the editor sees it: the fragments, add a block
        SaveFragmentDialog/                  Save to library: the draft of a fragment (save-fragment.state)
        canvas/                              the canvas and what it draws
          BlueprintCanvas.svelte, CanvasToolbar.svelte, DeletableEdge.svelte, DropSpot.svelte
          UpdateNotice.svelte                a newer version of a block
          node-keys.attachments.ts           Enter or Space on a focused node opens it, as a click
          blueprint-canvas.context.ts        what the nodes and edges read from the canvas
          flow-theme.css                     the colours of the app on every Svelte Flow canvas
          CanvasCurtain/                     what covers the blueprint until it is ready: the animated
                                             logo, the slow line, the load error (canvas-curtain.state.svelte.ts)
          node-appearance-preference.state.svelte.ts   the viewer's node style: the local copy of `platform/user-state`
          nodes/                             one node view and one start view per node style,
                                             node-appearances.registry.ts (style → views), MergeNode
                                             (one small view for each style), follow-handles.effect
                                             (xyflow measures the handles again when the ports change)
        catalog/                             CatalogIcon, CatalogItem, QuickAddMenu/ (quick-add.state.svelte.ts)
        palette-drag/                        a palette entry dragged to the canvas with the pointer
          palette-drag.state.svelte.ts       entry, pointer, spot, the canvas as a drop target
          palette-drag.attachments.ts        dragToCanvas (a palette row), acceptPaletteDrop (the canvas)
          PaletteDragGhost.svelte            the dragged icon, in place of the pointer
        side-panel/                          palette (nothing inspected) / inspector of the inspected node
                                             or block / the box selection / the start node
          StartPanel/                        the panel of the start node: its title, and the zone
                                             pipelinePoints.startPanel for its body
          PalettePanel.svelte                the tabs Nodes and Library (LibraryPalette/). With `loading` or
                                             `failure` of `EditorLibrary`, the library is not "empty"
                                             and a linked fragment is not "gone"
          FragmentInspector/                 a block: version, parameters, update, detach, remove
                                             (block-inspector.state.svelte.ts)
          SelectionPanel/                    the selected nodes and their parameters
          NodeInspector/                     the inspector: the fields of node/ for the kind of the
                                             node (NodeKindFields): two tabs, the switch form, or none;
                                             read only for a fragment that the reader cannot edit
    library/                                 the library pages, and what they share with the editor
      FragmentLibrary/                       the grid: search, tabs (Organization, Favorites, Community),
                                             tags or sources, the upstream strip (fragment-library.state)
      FragmentDetail/                        one fragment: the graph of its nodes with the inspector of
                                             the editor (FragmentGraph, FragmentNodes; changed and
                                             published as a version: fragment-edit.state; a link
                                             pulled onto empty canvas adds a node with QuickAddMenu),
                                             parameters,
                                             versions, usages, delete (DeleteFragmentZone); the
                                             upstream cards, publish, compare and pipeline picker
                                             dialogs (fragment-detail.state, publish-form.state)
      fragment-links.state.svelte.ts         the fragments as links of the second sidebar
      VersionHistory, ParameterKey, FavoriteButton, SourceLine (VersionBadge and FragmentIcon are in @shared)
```

## Routes & nav

| Mount | Path | Permission | Component |
|---|---|---|---|
| `project` | (the mount's own path) | `LIST_PIPELINES_BY_PROJECT` | `DashboardPipelinePage` |
| `project` | `create` (`?starter=`) | `CREATE_PIPELINE` | `PipelineCreationPage` |
| `project` | `edit/:pipelineId` | `UPDATE_PIPELINE` | `PipelineUpdatePage` |
| `project` | `pipelines/:pipelineId` | `READ_PIPELINE` | `FilePipelinePage` |
| `project` | `pipelines/:pipelineId/jobs` | `LIST_JOBS_BY_PIPELINE` | `PipelineJobsPage` |
| `workspace` | `library` | `LIST_PIPELINES_BY_WORKSPACE` | `FragmentLibraryPage` |
| `workspace` | `library/:fragmentId` | `LIST_PIPELINES_BY_WORKSPACE` | `FragmentDetailPage` |

The project page, `edit/:pipelineId`, `pipelines/:pipelineId`, `pipelines/:pipelineId/jobs` and
`library/:fragmentId` have the share button of the top bar (`share: true`). The others are forms
or a list that the sidebar opens. A shared link opens the same view, because the view is in the
URL: the filters of the jobs (`?branch=&event=&author=&pr=`, `createJobFilters`), and the ref and
the tab of a file pipeline (`?ref=branch:dev&tab=scripting`, `createFilePipeline`, the ref with
`toValue` / `fromValue` of `commit-ref.mapper.ts`). `createSearchParams` of `@platform/context`
reads them and writes them in place of the current history entry. A default value writes no
parameter.

**Nav entries**: Library, in the workspace section, and Pipelines, the project index, in the
sidebar of a project, with a "+" to `create` (`CREATE_PIPELINE`). While it shows, the second sidebar lists the fragments of the library
(`shell.secondSidebarLinks: fragmentLinks`), under a search field that filters them by name
(`shell.secondSidebarSearch: fragmentSearch`). On the Library list the trail is the root alone,
the current crumb (its row has the title of the root), and the crumb of a fragment is its name.

The jobs **list** route is owned here, not by [`jobs`](../jobs/AGENTS.md): the page needs a
**Run** action, which is a pipeline operation. `PipelineJobsPage` renders `JobsPage` (imported
from `jobs`'s public API) and supplies that action. The job **details** route
(`pipelines/:pipelineId/jobs/:jobId`) is owned by `jobs` itself — it needs nothing from here —
and this module links to it with `scyllaNavigate.goToJobDetails(...)`, never by importing
the page.

## Rules that bite here

- **The state of a pipeline is the state of the server.** `PipelineSummary.live` is the state of
  its jobs that run or wait (`running`, else `pending`, else `awaiting_approval`), from the proto
  field `live_status`. Never read the deprecated `active`: the server fills it only for the old
  clients, and it does not tell a job that runs from a job that waits. A row, a footer and a
  widget show this state with its own shape (`toStatusState`) and its own text. A job that waits
  is pending, never running. Never make a state from `startedAt` or from another job.
- **The pipelines of a project card come from `widget-injections/project-card/`.** It fills the
  zones `cardBadge`, `cardBody` and `cardFooter` of `project`. Each part runs
  `pipelineQueries.ofProjects` with the `batch` of its card: the cards of a batch make one call.
  A click on a row opens the jobs of the pipeline (an `<a>`, so a middle click opens a tab), and
  writes the project and the pipeline in `contextStore`. The Run button runs at the head of the
  default branch, with no dialog, and needs `RUN_PIPELINE` on the project. The context of a zone
  has the `density` of the section: `cardBody` shows in the comfortable card only, and the footer
  draws its line for each density (no border in a tile, where it is centered).
  A failed read of the batch shows one time on each card: in the body, with "Try again", else in
  the footer.

- **A block of the library is drawn, never saved.** The document always holds the nodes of a
  linked fragment, with the prefix of their block (`instantiate`), so the server runs them as any
  node. The `FragmentLink`s are kept apart and sent with the save. `nodesToFlow` folds the nodes
  of a link into one `fragmentNode`, and `flowToNodes` unfolds it: a dependency on a block is a
  dependency on its last nodes. A link whose nodes changed in the Scripting tab is drawn as its
  nodes. Only a saved pipeline links a fragment (`linkable`).
- **A new version is proposed, never applied.** `proposedVersion` is the latest one, unless the
  pipeline skipped it. Only the author and the workspace admins publish a version
  (`canPublishVersion`).
- **`fragment.queries.ts` types its repository by the interface**, not by `typeof
  PipelineModule.domain`: the module imports `fragmentLinks`, which reads these queries, and the
  type import would close a cycle.
- **A fragment changes on its page, as a new version.** `fragment-edit.state` keeps the changed
  nodes until `publish`; `editedParameters` keeps the choices of the author and exposes only the
  variables that the change adds. The page of a linked fragment, and the marketplace, show the
  same graph and inspector read only.
- **A deletion keeps the pipelines running.** `canDeleteFragment`: the author or an admin, and
  only an admin for a linked fragment. A public fragment is not deleted (`fragmentDeleteIssue`):
  other workspaces link it. The confirmation names how many pipelines lose the updates.
- **The marketplace reaches the library, never the reverse.** A fragment knows its `source`:
  `linked` keeps the numbers of the publisher, and its `upstream` versions wait for an admin
  (`pendingUpstream`, `acceptUpstream`, `skipUpstream`) before pipelines are proposed them; a
  linked fragment never publishes a version. `forked` starts at v1 and shows the next release of
  the publisher, never applies it. The [marketplace](../marketplace/AGENTS.md) feature imports
  the barrel to add a package; nothing here imports it.
- **Going public is checked, then chosen version by version.** `publicationChecks` stops a
  secret default and a node that names the workspace, and warns on the rest. `publication.name`
  holds the name without its scope: `publicName(slug, name)` makes `@slug/name`. A new version is
  public only with `autoPublish` (`withNewVersion`).

- **`pipelineQueries.summaries` is one call for the dashboard**, in place of one
  `ListPipelineJobs` call for each pipeline. Its key is under `['pipelines', 'workspace', id]`.
  The server needs the same permission as the list of the workspace pipelines: gate on
  `LIST_PIPELINES_BY_WORKSPACE`. The health is the last ended job of the default branch:
  `green` when it completed, `red` for another end, `none` when no job ended.

- **`pipelineQueries.byId` does not refetch on a focus or on a reconnect.** It is the document of
  the editor. A new document replaces the draft (`pipeline-document.state.svelte.ts`), and a new
  version in the repository lets a save overwrite the change of another person. A mount or an
  invalidation still reads it again.
- **`pipelineQueries.byProject` reads the whole list of the project, and the dashboard cuts the
  page** (`pageOf`). The height of the table area gives the page size, which is not in the query
  key: a resize changes the page with no call. The frame stays on an error, so the measure
  stays. A failed refetch keeps the rows.
- **The rows per page are a choice of the person** (« Rows per page »: Auto, 10, 25, 50, 100),
  in the user-state key `pipeline-page-size` (`pipeline-page-size.user-state.ts`). Auto is the
  height of the table area. The page is in the URL (`?page=`), page 1 leaves it out.
- **The history of a row loads alone.** A row that comes in (a new page, a taller window) shows
  its skeleton; the other rows keep their bars (`PipelineTable`, `isHistoryLoading`).
- **Query options come from `pipeline.queries.ts`**, and the key factories are exported
  publicly so other modules invalidate what this one reads. After `run()`, also invalidate
  `JOBS_QUERY_KEY(pipelineId)` from `features/jobs` — a run creates a job.
- **One word from the backend to the screen: node.** The protos, the JSON text of the editor,
  the domain (`PipelineNodeEntity`, `PipelineEntity.nodes`, `nodeCount`), the views of the jobs and
  of the dashboard, and the texts of the editor all say node. A node is not sequential: nodes that
  do not wait for each other run together, in the same stage. In the blueprint, the objects of
  xyflow are flow nodes (`FlowNode`, `PipelineFlowNode`, `flowNodes`), and the data of a pipeline
  flow node is its node: `flowNode.data.node`. Do not call a node a step or a job: a job is a run.
- **CodeMirror is a legitimate use of `$effect`** in `ui/editor/controls/code-editor.effect.svelte.ts` — it's a system 
  outside Svelte that must be synchronized imperatively. That licence does not extend to the rest 
  of the module, which uses Runes.
- **`blueprint.state.svelte.ts` is the graph ViewModel** — it uses Svelte Runes (`$state`, 
  `$effect`) to keep nodes and edges in sync with the document. The canvas takes it as a prop and 
  binds directly to its reactive state.
- **`pipeline-document.state.svelte.ts` holds `script` + `initialScript` only** — draft editor text 
  and the baseline for the dirty check. It is UI state, not server state. Never put the fetched 
  `PipelineEntity` in it. A refetch moves the baseline and never erases an unsaved edit: the
  document follows the server only when it is clean. So a failed background refetch keeps the
  editor too (`isLoadingError`, not `isError`, in `PipelineUpdate.page.svelte`). The fragment
  links follow the same rule (`fragment-links.state.svelte.ts`).
- **A save that succeeds makes the sent version the saved one at once** (`createUnsavedChanges`:
  `send()`, then `markSaved` on the document and the links), before the server sends it back. The
  page calls `done` in the `onSuccess` of `mutate`, and the editor then calls `onSaved`. The create
  page goes back to the project (`returnToProject`), or to the form of a push trigger after a
  starter that runs at each push (see "Starters"); the update page stays on the editor. `pipelineMutations.create` and `update` do not navigate:
  their `onSuccess` runs before `done`, and the leave guard would hold the navigation. The guard
  reads the dirty state at each navigation, not at the last run of its effect. A failed save marks
  nothing: the guard stays. A name that is typed and not applied yet is an unsaved change too.
- **The blueprint has one side panel, on the right.** It shows `blueprint.inspected`, which only
  a click sets (`blueprint.inspect(id)`): a click on a node (or Enter or Space on a focused node,
  `openNodeOnKey`), a click on a palette entry, a pick in `QuickAddMenu`. A drag, a drop and a box selection never open it (`selectNodesOnDrag={false}`);
  a click on the empty canvas closes it. Nothing inspected: the palette. A node: its inspector.
  The panel derives its mode from `blueprint.inspected`; never store it. The canvas selection is
  xyflow's and is not the panel's state. `blueprint.selecting` tells when the selection panel
  shows: a selection that is more than the inspected node (a click inspects a
  node, and `inspect` keeps only that node selected). It goes before the inspector: a box drawn
  while an inspector is open takes the panel. The template follows `mode` only. The **Select** button of `CanvasToolbar`
  sets `selectionOnDrag` (a local `$state` of `BlueprintCanvas`), as Shift does.
  The selection panel shows the nodes and the parameters they give, and is the one place that
  saves or deletes the selection, in its footer like the inspector. Nothing floats on the canvas.
- **The scripting tab edits the document, never a copy.** `createPipelineScripting` reads
  `doc.nodes` and writes `doc.setNodes(...)` with the operations of `domain/entities/pipeline.entity.ts`,
  as the blueprint does. The nodes are views of the document, not files. A document that does
  not parse, or that repeats a node id or a dependency (`hasRepeats`), shows the full document
  only: the "By node" tab is disabled and `NodesView` is not rendered, since its lists are keyed by
  id. The text is never rewritten to remove the repeat.
- **Two nodes with the same id: shown, marked, never repaired.** `pipelineIssue` refuses them
  (`repeated-ids`), so Save is disabled and the header says why (`doc.issue`). The blueprint draws
  each of them (a repeat gets a node key of its own, `build#2`, its node keeps its id), marks them
  in red (`PipelineFlowNodeData.repeated`), and is read-only (`blueprint.readOnly`): an edit goes through
  the ids, so it would change the wrong node. The user fixes the ids in the Scripting tab.
- **One draft per node** (`node-drafts.state.svelte.ts`). The panes that show a node and its properties
  panel share it, or each would write its own copy and undo the other's edits. A node that the
  document changed from elsewhere (the full document, the blueprint) gets a new draft: its
  signature (`definitionOf`) no longer matches what the draft wrote. Each draft is built in its
  own `$effect.root`: its deriveds must outlive the component that asked for it first, which a
  rename or a new tab mounts again. Because the roots have no component owner, `draftOf` prunes
  the drafts of the nodes that left the document, and `PipelineScripting` calls `dispose()` when
  it unmounts.
- **The node list shows stages, not a tree** (`nodeRows`, `nodeStages`). The dependencies are a
  graph: a tree would put a node under one of its dependencies only. A stage is the blueprint
  column (the longest path); each row writes all its dependencies (`← build, lint`), and the
  node under the pointer, else the open one, shows its links (`nodeRelations`): the nodes it waits
  for with an `info` bar on the left, the nodes that wait for it with a `primary` bar. Only the
  bar changes, not the background: the rows stay readable. The list has no order of its own.
- **A drop in the node list sets dependencies; it does not reorder** (`moveNode`). A node
  dropped on another one waits for that one only; with Alt it is added to the others; dropped on
  the header ("runs first"), it waits for none. Dropped on a node that waits for it, it first
  leaves its place: the nodes that waited for it wait for what it waited for, so no loop is
  possible and every node but the dragged one is a target. `moveNode` shows a toast with "Undo"
  when dependencies are removed (the list of them is formatted with `Intl.ListFormat` in the
  active locale): the editor has no history. A drop on a node that left the document during the
  drag changes nothing. The "runs first" zone covers the header and the hint takes the place of
  the footer button: a row that moves at `dragstart` can cancel a native drag.
- **The drag source of a node is its grip, not its row.** Firefox does not start a native drag
  from a mousedown on a `<button>`, and nearly all the row is a button. The grip
  (`GripVerticalIcon`, `aria-hidden`, shown on hover and focus, its width always kept) carries
  `dragNode`; the `<li>` is only a drop target (`acceptNodeDrop`). The id travels in the private
  type `application/x-scylla-node`, never `text/plain`: an editor or an input would take the id
  as text. If the grip leaves the list during a drag, no `dragend` comes: its cleanup ends the
  drag.
- **`NodesView` has two `ResizablePaneGroup`s, and the outer one never changes its panes.** The
  outer group holds three panes that are always there: the list, the middle and the properties.
  The open nodes are one or two panes in a group of their own inside the middle. paneforge builds a
  layout again from the default sizes when the number of panes of a group changes (it also pairs
  the i-th handle with the i-th and (i+1)-th pane, so a hidden pane between two others cannot be
  faked with a collapsed pane): a second node would reset the sizes of the list and of the
  properties, and open a list the user closed. Only the sizes of the two nodes start again, at
  half each. The properties pane stays when no node is focused (collapsed, its handle hidden), for
  the same reason. A handle between two panes; the toggle of the list is at the start of the tab
  bar of the first node pane, the one of the properties at the end of the tab bar of the last node
  pane (`PanelToggle`, passed to `NodePane` / `NodeTabs` as `leading` / `trailing` snippets). A side
  panel closes by a drag under its minimum, by its toggle button, or because the view is too
  narrow: the list below 800 px, the properties below 1100 px, measured on the
  `NodesView` root (`createCompactContainer`), not on the viewport. **The ViewModel is the source of
  truth** (`nodes-view.state.svelte.ts`): `open` is the user's choice, else the width, and the
  properties are also closed while no node is focused (`hasProperties`), which keeps the choice.
  One effect per panel calls `pane.collapse()` / `pane.expand()` to follow `open`, with the call
  untracked (a tracked call would run again at each drag node and undo a drag that collapses).
  `onCollapse` / `onExpand` write the choice, only when they disagree with `open`: a collapse
  that the width or the lack of a node caused stores nothing. Sizes are percent (`NODES_VIEW_SIZES`)
  and are not stored: they last for the visit. `defaultSize` of a pane stays constant, else a
  toggle resets the sizes of the group: it is read once, when the ViewModel is created
  (`defaultSize` of a `SidePanel`: the size of the state at that moment, `0` for a panel that is
  closed then, e.g. the properties of a pipeline with no node). The sync effect does nothing while
  paneforge has no layout for the pane (`getSize()` is `undefined`; `collapse()` would throw an
  assertion). A panel that a narrow first measure hides closes without a transition: the group
  has `transition-none` until a frame after the first measure (`animated`, from
  `createCompactContainer`'s `measured`). The DOM ids of the panes are prefixed (`nodes-view-*`,
  `blueprint-*`), as paneforge uses them as element ids.
- **Two panes at most** (`node-panes.state.svelte.ts`). A node can be open in both. It takes the ids in
  the order of the list (`nodeRows`, run order), so the first node opened is the first of the list.
  The properties panel shows the node of the focused pane. The tabs of a node that leaves the
  document are dropped (derived, no effect); a rename follows in the tabs (`panes.rename`,
  called before the document changes). Each pane mounts one editor per node (`{#key node.id}`),
  so two nodes do not share an undo history.
- **The dependency picker offers `dependencyCandidates` only**: the rule of `canConnect` (see
  "No loop of dependencies"), so a pick cannot make a loop. A candidate comes with no port and
  with each of its ports (`<switch>:<port>`, `<node>:error`); a drop in the list sets a need
  with no port.
- **The pipeline name is edited in the header** (`PipelineNameField`), never in the panel: it is
  the name of the whole document. The start node of a new pipeline opens nothing in the editor.
  The start node of a saved pipeline (`startPanel` of `createBlueprint`) and of a `locked` graph
  opens `StartPanel` (`inspectedStart`): what starts the pipeline. The file page shows the
  settings of the file when nothing is inspected.
- **The start node shows what starts the pipeline through two zones** (`pipelinePoints`):
  `startBadge` in the node (a count) and `startPanel` in the body of `StartPanel`. The module
  `triggers` fills them with a widget injection: it imports `pipeline`, so `pipeline` cannot
  import it (a module cycle). With no injection (no `MANAGE_TRIGGERS`), the panel says that only
  the members who manage the triggers see them.
- **The side panel of the blueprint is a paneforge pane** (`ResizablePane`), right of the
  canvas in one `ResizablePaneGroup` with `autoSaveId="scylla.blueprint.side-panel"`. The pane is
  keyed by the mode (`{#key mode}`) and each mode has its own `SIDE_PANEL_SIZES` (percent), so
  the group saves one width per mode: the layout is keyed by the constraints of the panes. The
  inspector holds code, so it is wider than the palette.
- **A narrow blueprint puts the side panel under the canvas.** `PipelineBlueprint` measures its
  own box (`createCompactContainer`, not the viewport): narrower than `STACK_BELOW_PX` (640), the
  group is `vertical` and the pane takes `STACKED_SIDE_PANEL_SIZES` (percent of the height). These
  constraints differ from those beside the canvas, so paneforge saves the two places apart; the
  pane is keyed by `mode:stacked`. A panel too low for the code of a node scrolls the Code tab.
  The other parts of a narrow editor use container queries: the header puts the name on a row of
  its own below `@2xl` of the editor, and `CanvasToolbar` shows Select and Arrange as icons only
  below `@md` of the canvas pane (the label stays for a screen reader, and in a `title`).
- **The user never sees the first fit.** The edit page shows the editor at once: the header has
  a skeleton in the name field, no status, and Save and the Scripting tab are disabled until the
  pipeline comes (`missing`, `MissingDocument`). `PipelineBlueprint` mounts with the document
  only: a graph built before keeps the places of an empty one. In it, the canvas mounts after the
  first layout of the panes (`onLayoutChange`), and the panes have no transition until the canvas
  is ready, so the first fit is at the final width. The canvas is ready when Svelte Flow is
  initialised and the `fitView` promise resolves (the nodes are measured, the view is fitted).
  The fit zooms out to `MIN_ZOOM` (0.1) at most, so no node of a long pipeline is cut at the edge.
  Until then, `CanvasCurtain` covers the canvas and the side panel with the look of an empty
  canvas, and the blueprint is `inert`: the user does not see the side panel or the view move.
  The times are in `CURTAIN_TIMES`: nothing for 300 ms, then the logo for 400 ms at least, a
  line after 4 s; the logo fades out in 120 ms, then the curtain in 150 ms (`exit`). With reduced motion,
  the dots do not move and a line says that the pipeline loads. A failed load shows in the
  curtain, with Try again (`refetch`), never as a page of its own.
- **The view frames the nodes until the user moves it.** `keepFitted` (`@scylla/ui`) fits again
  at each resize of the canvas while `fitted` is true. A pan or a zoom by the user (`onmove` with an event, or a
  zoom button) sets it to false; the fit button sets it to true. Use `onmove`, not `onmovestart`:
  a click on the pane starts a move with no change of the view.
- **A rebuild from the document keeps the canvas state.** When the document changes from outside
  (the script tab), the graph is built again: a node that is still there keeps its position and
  its selection, and only a new one is laid out. The document must also read back what it
  writes (`nodesOf(withNodes(nodes))` equals `nodes`, with an empty `workingDir` read as none):
  else each edit is taken for an outside change. An outside change of the inspected node bumps
  `revision`: the inspector builds its draft again, and its next edit keeps the change.
- **A palette entry is dragged with the pointer, not with HTML drag and drop.** The browser
  draws the pointer of an HTML drag (with a "+" or a globe on macOS) and cannot hide it or
  change the dragged picture on the way. `dragToCanvas` (`palette-drag.attachments.ts`)
  captures the pointer of a row: past 4 px a press is a drag, and the click that ends it, or an
  Escape, adds nothing. During a drag `<html>` hides the pointer (`cursor-none`), and
  `PaletteDragGhost` draws the entry's icon (`CatalogIcon`) centred on it, in a `Portal`, at
  each pointer move. `createPaletteDrag` holds the entry, the pointer and the `spot`; the canvas
  registers itself with `acceptPaletteDrop` and gives the position of a drop (`nodePositionAt`:
  the middle of the node lands under the pointer, so the dragged icon is in the middle of the
  outline). A new drag source uses the same state.
- **The canvas outlines where a new node lands**: for a palette drag (`drag.spot`) and for a
  link pulled from an output onto empty canvas (`linkDropPoint`, on xyflow's `useConnection`).
  `DropSpot` draws the `footprint` of the current node style (`presenters/blueprint-geometry.presenter.ts`) in the
  front `ViewportPortal`, so it follows the zoom and no node hides it. No move transition: it
  must stay under the pointer.
- **A connection point reacts in a zone around it, with CSS only** (`HANDLE`, `handleClass`,
  `START_HANDLE_CLASS`). The `before` box of the handle is that zone. It goes far out of the node and only
  a little into it, so that the node can still be dragged. A hover changes the size of the point.
  Do not use `scale`: it also scales the `transform` with which xyflow centres a handle.
  Stacked ports (a switch, or a node with many outputs) add `STACKED_HANDLE_ZONE`: the handles are 16 to
  20 px apart, and a taller zone would take the wrong port.
  A link is made by a pull only (`clickConnect={false}`): with this zone, two clicks near two
  nodes would make a link.
- **A node id follows the server's rule** (`NodeIdRule` in scylla-domain, `NodeId` in the
  protos): trimmed, 1 to 128 of `a-z`, `0-9`, `-`, `_`. `nodeIdIssue` (`domain/structs/node-id.struct.ts`)
  is that rule; keep both the same. A refused id is shown on the node, in the inspector while it
  is typed (with `toNodeId`, the nearest valid id, as a suggestion), and stops the save before
  the server is called (`SavePipelineUseCase`). It is applied like any edit, never held back.
- **No loop of dependencies.** `blueprint.canConnect` refuses a link whose source already waits
  for its target (`waitsFor`, `domain/entities/pipeline.entity.ts`). A document typed by hand can
  still hold a loop: every walk of the dependencies must end on one (`nodeDepths` cuts the
  loop where it closes).
- **A detached node is shown, not fixed.** A node with no edge into it is linked to the start
  node on save (it has no `deps`). `blueprint.isDetached(id)` puts a warning on the node and in
  the inspector; the canvas does not add the edge itself.
- **The inspector applies each edit at once** (`blueprint.updateNode`), also when the node
  cannot run yet: the inspector, the node and the document always show the same node, and
  `nodeRunIssue` (no command, empty script) is shown on the node and in the inspector. Never hold
  an edit back: a held edit is lost when the panel closes. A rename is applied on blur or Enter
  (`draft.rename()` → `renameNode`), never per keystroke: the panel is keyed by the node id
  and rebuilds on a rename. The inspector keeps the id that `renameNode` returns, so a refused
  id does not stay typed.
- **A link dropped on empty canvas opens `QuickAddMenu`** (`onconnectend`, `link: { after }`);
  the selected edge's `+` opens it too, to insert a node (`link: { replacing }`). Both go
  through `blueprint.addNode(nodeId, definition, placement)`. The menu is a combobox: the focus
  stays in the search, `aria-activedescendant` names the active option, Tab closes the menu.
- **Node styles are a registry.** `NODE_APPEARANCES` (`presentation/node-appearance.user-state.ts`) names them,
  `canvas/nodes/node-appearances.registry.ts` maps each to a node view (`PipelineNodeViewProps`), a start view
  (`StartNodeViewProps`), an `anchor`, a label and an icon. A new style is one name, two views
  and one entry: `PipelineNode` and `StartNode` only dispatch. The nodes read the style from the
  canvas context (`blueprint-canvas.context.ts`), since xyflow gives a node only its own props.
  The label of a node is part of the node element, so that xyflow measures it.
- **Sizes of the nodes live in `presenters/blueprint-geometry.presenter.ts`**: the views set their width from it,
  the handles of a minimal node and the `anchor` (`nodePositionAt`: a dropped node lands on its
  middle, not its corner) are computed from it. Do not write these sizes as Tailwind classes.
- **The rules of a pipeline are in `domain/`**: the id and name rules on their value objects,
  the graph of the nodes on the pipeline, the rest of a node on the node. A view never writes
  its own copy of one. What only serves the display (a preview, an icon, a layout, the JSON
  format of the editor) stays in `presentation/`, beside its users.
- **A save goes through `SavePipelineUseCase`** (`pipelineMutations.create` / `update`). It
  refuses a pipeline that breaks a rule of the server, with an `InvalidPipelineError`: nothing is
  sent. `pipeline.queries.ts` turns the issue into a translated message, and the error toast of
  the app shows it. The editor does not check the rules itself.
- **A node carries `timeoutSeconds` and `retries`.** `timeoutSeconds` is optional: absent means the
  server default, or no time limit. `retries` is 0 to 10, absent means 0. The node draft
  (`node-draft.state.svelte.ts`) checks the ranges (1 to 604800 for the timeout); a value out of
  range is shown as an error in `NodeTimeoutRetriesFields` and is not applied, so the node keeps its
  last value in range. The JSON document writes both keys (`timeoutSeconds: null` and
  `retries: 0` when there is none) and reads them back as none, so `nodesOf(withNodes(nodes))`
  still equals `nodes`. The gRPC mapper also reads 0 retries as none.
- **Each field of a node goes through the document and the node draft.** A field that one of them
  does not copy is lost at the first save, with no message. So a new field of `PipelineNodeEntity`
  goes in `parseNode`, `serializeNode`, `definitionOf` and the `value` of the draft, also when no
  view edits it. `image` is such a field: only the full document edits it. The document has no key for
  `image` and `artifacts` when the node has none. `nodeFromDomain` always sends the field `artifacts` of a node
  that runs a step: with no field, the server keeps the paths that it has.
- **A wrong path of a file to keep stays in the draft** (`NodeArtifactsField`). `nodeIssue` gives the kind
  `artifacts`, so the save stops, and the message is under the path: the alert of the panel leaves this
  kind out. Never filter a wrong path: it would go with no message. Only a blank row is not saved. The
  second of two equal paths is wrong (`dist` and `./dist/` are one path for the server). The server
  checks what the client does not: a pattern that does not compile, and more than 20 paths typed in the
  full document.
- `blueprint-flow.mapper.ts` is the single translation between the flow graph and
  `PipelineNodeEntity[]`. Both directions live there; do not inline conversion in a component.
  The position of a node comes from the saved layout, else from `blueprint-layout.presenter.ts`.
- **The pipeline owns the places of its nodes.** All members see the same canvas, so they are not in
  `platform/user-state`. `byId` reads them with `getWithLayout`.
- **A saved node saves its place 500 ms after the end of a drag**, with no Save button and no toast
  (`meta: { showsOwnError: true }`). A node that the server does not hold (new or renamed) sends its
  place with the next Create or Update, in the same transaction as the node.
- **`saveLayout` uses `setQueryData`, not an invalidation.** A refetch replaces the draft of the
  editor. The places do not change the version of the pipeline.
- **Limits of the server:** 256 places in a request (a longer request is refused whole), 1,000,000
  at most on each axis, whole numbers. `withinLimit` and `toNodePlace` apply them. A node with no
  place gets an automatic place. A graph with repeated ids saves nothing. A `locked` graph (a
  file pipeline) saves its places: they are not in the file and do not change the version. A
  reader without `UPDATE_PIPELINE` moves the nodes for the visit only.
- Largest module in the codebase — respect the ~150-line component rule. New editor UI goes in
  the folder of `ui/editor/blueprint/` that has its responsibility (`canvas/`, `catalog/`,
  `palette-drag/`, `side-panel/`), new list UI in `ui/dashboard/PipelineTable/`. A field of a
  node goes in `ui/editor/node/`, a control of the editor in `ui/editor/controls/`.
  The root of `blueprint/` keeps only what the whole blueprint shares.
  Code that is not Svelte never goes in `ui/`: a text in `messages/`, what a view shows in
  `presenters/`, a conversion in `mappers/`.
- **`data-tour` attributes are anchors of the onboarding tour** (`pipelines` with `data-project-id`, `pipeline-editor`, `pipeline-submit`, and on each row
  `pipeline-history` / `pipeline-actions` / `pipeline-run` with `data-pipeline-id`,
  `data-pipeline-name`, `data-last-status`). Keep them on the same
  element when you move markup. The step of the triggers points at the menu button of the row
  (`data-part="row-actions-menu"` of `RowActions`): Triggers is an item of this menu, which is in
  the page only while the menu is open. The bars of `pipeline-history` have `data-item-id`, the newest bar last. See [`features/onboarding`](../onboarding/AGENTS.md#anchors).
- **Export writes the saved version as a file of the repository** (`ExportPipeline`). Only the
  edit page has it (`PipelineEditor` gets `pipelineId`). The button checks `READ_PIPELINE`: the
  route `export_pipeline` is in the same catalog cell as `get_pipeline`. The dialog reads the file
  of the selected format only while it is open (`pipelineQueries.fileExport`). Its key is under
  `PIPELINE_QUERY_KEY`, so a save refreshes it. With unsaved changes, the dialog says that the file
  has the saved version. The path comes from the server: do not build it in the client. A file has
  no form for a switch, a merge or a need on a port (`CONDITIONAL_NODES` on the server): when the
  saved nodes have one (`hasConditionalNodes`), Export is inert and says why (`exportIssue`), and
  nothing is sent. The draft does not count: the file has the saved version.

- **Starters: a new pipeline can start from a common case** (`PIPELINE_STARTERS`): `tests` (the
  dependencies, then the tests), `docker-image` (`docker build`, then `docker login` and
  `docker push`) and `deploy` (the tests, then a command on a server over SSH). Each step runs on
  the runner, with no container, and the code comes from the checkout of the linked repository.
  A secret is named in the env of a node (`REGISTRY_USER`, `REGISTRY_TOKEN`, `SSH_PRIVATE_KEY`)
  but not created: a run with a missing secret is refused, and the user adds it to the secrets of
  the project. The starter is in the URL (`create?starter=tests`): the empty list of the
  pipelines (`StarterCards`), the search bar (`pipeline.create.<starter>`) and the header of the
  create page (`StarterMenu`) open it. The create page keys the editor on the starter: a new
  starter is a new draft, in one frame. Before a starter replaces a draft with changes, the page
  asks (`createPipelineCreation`: `pick`, `confirm`, `cancel`); the question is outside the
  `{#key}`, so it closes with its motion. The create API takes no trigger: after Create, a starter
  with `trigger: 'push'` opens the form of a new push trigger of the new pipeline
  (`goToTriggers(id, name, { newKind: 'push' })`, thus `?kind=push`), for a member with
  `MANAGE_TRIGGERS` in a project whose link is not known to be absent. Else the page goes back to
  the project. Keep the order of the starters: it is the order of the use cases of the welcome
  dialog (`features/onboarding`).
- **The runner labels of an editor pipeline save at once, apart from the nodes**
  (`PipelineLabelsButton`, a popover of the header of the edit page, `UPDATE_PIPELINE`).
  `pipelineMutations.setRunnerLabels` sends only `agent` with the version of the repository, and
  sets the labels in the cached pipeline with `setQueryData`: an invalidation would read the
  document again. The repository keeps the new version, so the next save of the nodes is not a
  conflict. Only a runner with each label runs the jobs; a job keeps the labels of its creation.
  A file pipeline asks its labels with the key `agent` of its file: `FilePanel` shows them.
  The create page has the same popover (`CREATE_PIPELINE`), with no Save labels: the page keeps
  the labels, and Create sends them with the nodes (`SavePipelineInput.runnerLabels`). Thus the
  pipeline has its labels before its first job. The JSON document of the editor holds the name
  and the nodes only; Export writes the labels in the key `agent` of the file.
- **A file pipeline is read only, on a page of its own** (`pipelines/:pipelineId`, `READ_PIPELINE`:
  the route `get_file_pipeline` is in the catalog cell of `get_pipeline`). The list opens it
  with View (`goToFilePipeline`), and the edit page of a file pipeline redirects to it. For an
  editor pipeline, this page redirects to the edit page: the crumb of the pipeline on the pages
  under `pipelines/:pipelineId` (jobs, a job, triggers) links here for each source. It is the
  only crumb that names the pipeline there, with the name only (the id while the name is not
  known): the crumb of the jobs is "Jobs" only. The crumb of `create` is "New pipeline". The page
  is the editor page with no edit: `PipelineBlueprint` gets `locked` (the blueprint is
  `readOnly`: a click opens a node, a drag or Arrange saves the places), a `notice` in place of
  the notice of the repeated ids, and a `sidePanel(blueprint)` in place of the palette
  (`FilePanel`: `FileSettings` with the rules of `on`, the checkout, the runner, the list of the
  nodes, or the errors of the file; `FileNodePanel` for an inspected node, each field from
  `nodeDetails`, with a Copy of its script and a way back). The Scripting tab shows the text of the file with the colors of its
  format, read only. The branch picker reads the file at another ref
  (`pipelineQueries.file`, keyed under `PIPELINE_QUERY_KEY`). When the file has errors (not
  warnings) or cannot be read (none on the branch: `NOT_FOUND`), the graph shows the saved
  pipeline, faded (`dimmed`): the server keeps the last valid version of the default branch. The
  file query shows its own error (`showsOwnError`). The start node opens the triggers: the
  ones of `on` read only, and the schedules and webhooks of Scylla.
- **The list says the state of a file** under the name of a row (`originNote`): the number of
  errors on the default branch, a file that left the default branch, an archived editor
  pipeline, an editor pipeline whose key a file took (`keyTakenAt`: it runs, and sends no check).
  The default branch comes from the link of the project (`repositoryLinkQueries` of
  `integrations`, which checks `READ_REPOSITORY_LINK`); without it, the text says "the default
  branch".
- **A project of files keeps its Scylla pipelines** next to the file pipelines, in one list. Each
  row has a source badge (`PipelineStatus`, "From file" or "Scylla"; the icon only on a phone)
  when the project takes its pipelines from the files, and a file row has it in each project.
  An editor pipeline that an older server archived comes back when the source of the project goes
  to the editor, then to the files again: the archived note says it.
- **A file and a Scylla pipeline never share a key** (`scylla/<key>`, the name of their check).
  The server refuses a new name whose key a file has (`PIPELINE_KEY_TAKEN`); a file that comes
  later takes the key (`keyTakenAt`). The editor checks it first in a project of files:
  `createPipelineKeyCheck` reads `pipelineQueries.fileKeys` (only then), and the name field shows
  the file in its popover. Such a name is applied, and Create or Save stays off while it stays. A
  rename keeps its own key (`savedName`). `pipelineKey` copies the rule of the server; the server
  stays the judge of the letters out of ASCII.
- **The export opens from a link**: `?export=file` on the edit page (`goToEditPipeline(id, name,
  { exportFile: true })`, the "Export to file" button of a merge rule). Closing it removes the
  parameter. The dialog says which key the file takes and that its check moves to the file
  pipeline.
- **The Git events of a Scylla pipeline in a project of files wait for an admin.** Its push, pull
  request and tag triggers start runs only after `SetPipelineGitEvents` (`SET_PIPELINE_GIT_EVENTS`,
  a workspace admin; the area `git_events` of the roles). `createGitEvents` reads the link and
  the pipeline from their cache entries, and asks before each change (`GitEventsDialog`: the
  warning that nobody reviews the pipeline in a pull request, or the confirm of a revoke).
  `gitEventsMutations.set` writes the new origin into the cached pipeline. The triggers pages
  read them through the barrel; a member sees the reason and no action.
- **Run asks for a commit only with a linked repository** (`createRunRequest`). Without a link, or
  while the link loads, Run runs at once, as before. The dialog offers the branches and the tags
  (`ListRefs`, the default branch first and chosen) and a row to type a SHA (7 to 40 hex). The
  command bar runs with no ref. The input of `pipelineMutations.run` is `{ pipelineId, ref? }`:
  the guided tour reads `pipelineId` from it (`features/onboarding`).
- **The filters of the jobs show only with a linked repository**: a job with no commit matches
  no filter. A text field (author, PR number) applies its value on change or Enter, not per key.

## Conditional nodes: the rules that bite

- **A need is a node and a port** (`Dependency = { node, port? }`, the field keeps the name `deps`).
  No port opens when the node completed; a port of a switch when the switch chose it; `error`
  when a node that runs a step failed after its last attempt. Compare two needs with
  `sameDependency`, never with `===`. A node can need one node on two ports (`test` and
  `test:error`: always after `test`), never on the same pair two times (`hasRepeats`).
- **A switch and a merge run no step.** `workingDir`, `timeoutSeconds`, `retries`, `image` and `artifacts` are
  on `exec` and `script` only; a merge has no env either. Narrow with `runsStep(node)` before you
  read them. `NodeKindPicker` moves a node between a command and a script only: a switch or a
  merge comes from the palette (the group "Flow": If, Switch, Merge) and stays what it is.
- **The edges are the needs, and a port is a handle.** An edge from a port has
  `sourceHandle = port` and the id `<source>:<port>-><target>` (`edgeBetween`, `edgeId`);
  `flowToNodes` reads the handle back into the port. A switch has one source handle for each
  case, in order, then `otherwise`, and no plain one: xyflow draws an edge with no port from the
  first handle. A node that runs a step draws its plain handle first in the DOM for the same
  reason, then the red `error` one. When the ports of a node change, `followHandles` calls
  `updateNodeInternals`: xyflow measures the handles only at a resize, and a renamed handle
  leaves its edges with no start. A need on a port that its node does not have is kept, not
  drawn, and shown as an issue.
- **The error toggle is not saved** (`NodeErrorOutputField`): the server has no field for it.
  The handle shows while the toggle is on (a set in the blueprint and in the scripting
  ViewModel, for the visit) or while a need names the port. Off, it removes the needs on
  `error`, with the "Undo" toast.
- **A port is renamed on blur or Enter, as an id is** (`PortNameField`, `renameCase`): an empty
  name keeps the old one, a taken one gets a suffix. The draft says which port an edit renamed or
  removed (`PortChange`), and the ViewModels move the needs on it (`renamePort`) or remove them
  (`dropPort`) with an "Undo" that puts back the switch as it was and its needs. The blueprint
  bumps `revision` on that undo: the inspector is keyed by it and builds its draft again.
- **`error` is a reserved port name.** It is the error port of a node that runs a step, and
  nothing else: no case and no `otherwise` has it (`reserved-port`, as `ReservedName` on the
  server). So `port === ERROR_PORT` means the error port everywhere: the red handles and edges,
  `canConnect`, the path of a job. `PortNameField` says it as it is typed, and the draft keeps the
  old name, as for an empty one. A document typed by hand with it shows the issue and stops the save.
- **The saved layout holds places only.** A switch and a merge have a place as each node has; the
  edges and their ports come from the needs, never from the layout (`nodesToFlow`). A save sends
  the needs with their ports and the places of the new nodes in the same request.
- **A rename of a node follows into the outputs that a switch reads** (`withRenamedReference`).
- **The checks of the server are in the domain.** `switchIssue` and `needIssue` check one node,
  `nodeIssues` adds what the pipeline decides (a port that its node does not have, an output of a
  node that does not run a step before the switch). `pipelineIssue` refuses each of these issues
  (`nodes`), and a node that cannot run yet (no command, empty script): the server always refuses it,
  and its text is not translated. So Save is off, the header names the nodes, and
  `SavePipelineUseCase` sends nothing. The edit itself is never held back. The canvas, the list and
  the properties read the issue from `nodeIssues` of the document (`issueOf`), not of the node alone.
- **The JSON tab writes a need as a text** (`dependencyText`, `parseDependency`): `build`, or
  `is-main:true`. A node id and a port never hold a `:`; an empty port reads as no port. A switch
  is `kind: 'switch', switch: { cases, otherwise, allMatches }` (`otherwise: null` for none), a
  merge `kind: 'merge', merge: {}`. A rule gets the right value its test needs, so it reads back
  what it writes.
- **The literals of a number test follow `f64::from_str`**, once trimmed: `1e3`, `-.5` and `5.`
  are numbers; `0x10`, `inf` and an empty text are not.

## Before done

`pnpm typecheck && pnpm test && pnpm lint && pnpm depcruise && pnpm depcruise:cycles && pnpm i18n:collisions`
— all clean.
New strings: `pnpm extract && pnpm compile`.
