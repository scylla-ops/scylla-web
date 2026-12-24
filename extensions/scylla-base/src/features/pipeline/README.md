# Pipeline

> [Scylla frontend](../../../../../README.md) › `features/` › **pipeline** ·
> [agent guide](./AGENTS.md) · [architecture](../../../../../docs/architecture.md)

A pipeline is the definition of what Scylla runs: an ordered graph of nodes belonging to a
project. This is the largest module in the frontend, and it covers both halves of the
lifecycle — authoring a pipeline and watching it run.

## What it covers

- **The project's pipeline dashboard** (the project index route) — every pipeline in the
  project, with its last run, its status and a chart. Each run in that chart, and the last-run
  cell, opens that job's details page in [jobs](../jobs/README.md); "View jobs" still opens the
  full, unclipped list.
- **The editor** — creating and updating a pipeline, in two coordinated views.
- **File pipelines** — a pipeline that comes from a file of the linked repository. Its page is
  the editor page, read only: the change goes in the repository, so Scylla shows the file and
  its errors, at the branch or the tag that the user picks. A project of files keeps its Scylla
  pipelines in the same list, each row with its source. A file and a Scylla pipeline never share
  a key, which names their check: the editor refuses a name whose key a file has, and a file that
  comes later takes the key. Nobody reviews a Scylla pipeline in a pull request, so its push,
  pull request and tag triggers wait for the opt-in of a workspace admin (the state, the dialog
  and the note are here, for each page that shows these triggers), and only an export to a file
  makes it a required check.
- **Running** — the Run action, and the jobs page that follows it. With a linked repository,
  Run asks for the commit to run, and the jobs page can filter the jobs by branch, event, author
  and pull request.
- **The library** — nodes saved once and used by many pipelines of the workspace. See below.
- **Workspace-wide reads** — pipeline metadata across every project, for the
  [dashboard](../dashboard/README.md).

## Metadata vs entity

The most important modelling decision here is that a pipeline has two shapes:

- **`PipelineMetadata`** — id, name, project, status. What a *list* needs.
- **`PipelineEntity`** — the whole thing, including its `PipelineNodeEntity[]`. What the *editor*
  needs.

The repository exposes them through different methods, and lists never fetch the full entity.
On a project with fifty pipelines that is the difference between fifty node graphs crossing the
wire and none. If you are adding a column to a list, add it to the metadata; reach for
`getById` only when you genuinely need the nodes.

## The editor: two views of one definition

`PipelineEditor` presents a pipeline as both a **visual graph** and a **script**, and the two
stay in sync.

The graph is [@xyflow/svelte](https://xyflow.dev): `BlueprintCanvas` with custom nodes
(`StartNode`, `PipelineNode`) and a custom edge (`DeletableEdge`). `blueprint.state.svelte.ts` is the
ViewModel (Svelte Runes-based) that owns the nodes and edges, keeping them in sync with the
document. `mappers/blueprint-flow.mapper.ts` is the single place that translates between the graph and the
domain's `PipelineNodeEntity[]` — both directions, so the round-trip can't drift. It's written in pure
TypeScript and thoroughly tested.

### One panel instead of dialogs

A modal would hide the graph while you write a script. The blueprint has a single panel on the
right: the **palette**, or the **inspector** of the node you
clicked. You don't add and edit at the same time, so one panel is enough, and the left side
stays free for the app's own sidebar.

While you drag an entry from the palette over the canvas, or pull a link from a node onto empty
canvas, a dashed outline shows the place the new node will take, in the size of your node style
and at the zoom of the canvas. During a palette drag the pointer is hidden and the icon of the
entry takes its place: over the canvas, it is in the middle of the outline, where the middle of
the new node lands.

This drag is the app's, not the browser's drag and drop. The browser draws the pointer of its
own drag (with a "+" or a globe on macOS), cannot change the dragged picture on the way, and
reports the pointer only about every 50 ms. Drawing the drag in the app removes these limits,
and leaves room to make it richer later.

The panel opens on a click only. Moving a node, dropping a node or drawing a selection box
leaves it as it is: an inspector that opens while you arrange the graph gets in the way. Its
state is the clicked node, kept apart from the canvas selection, so a refresh of the graph from
the document does not close it. You can widen the panel; the palette and the inspector each
keep their own width.

The pipeline's name is not a node: it is the title of the document, so it is edited in the
header, next to Save, where it is always visible.

A node with no link into it has no dependency, so saving links it to the start of the
pipeline. The canvas shows a warning on that node instead of drawing the link itself: you see
what will happen, and you can still connect it to the node you meant.

- The palette offers blank nodes (bash, sh, command) and **templates**. Click to add, or drag
  onto the canvas to place. Templates come from `NodeTemplateRepository`: built in today, served
  by the backend later, without the palette changing.
- Dropping a link on empty canvas opens a small menu to pick the next node right there; the `+`
  of a selected edge inserts a node in it.
- The inspector applies every edit to the draft at once — there is no Save in the panel; the
  header's Save still saves the pipeline. A node that cannot run yet (no command, empty script)
  is applied too, and the inspector and the node both say why. The header names it, and Save waits
  for its step, because the server refuses the pipeline. Holding the edit back would show
  one node in the panel and another on the canvas, and lose the edit when the panel closes.

### The canvas opens on a still view

Svelte Flow measures the nodes before it can frame them, and the panes take their width after
they mount. When the user saw these steps, the view jumped and zoomed while it centred on the
nodes. Now a curtain with the look of an empty canvas covers the blueprint, the side panel too,
until the view is fitted at its final width. A load that ends within 300 ms shows nothing more;
a longer one shows the Scylla logo, its four dots lit in turn; a load that fails says so in the
canvas, with Try again. Then the graph and the panel fade in, already in place. The header is
there from the start, so the page does not change its shape when the pipeline comes.

### Node styles

The viewer picks how nodes look: **detailed** (a card: icon, id, what it runs, folder,
variables) or **simplified** (a flat square with the kind's icon, the id under it). The choice is
a per-browser convenience, kept in `localStorage`. Styles are a registry
(`canvas/nodes/node-appearances.registry.ts`), so a new one is a view of a node, a view of the start node and
one entry — the canvas, the switch and the layout do not change.

### The scripting tab: one node at a time

As one JSON text, a shell script is a JSON string, with `\n` and `\"` in it, and a pipeline of
ten nodes is hundreds of lines to scroll. The scripting tab has two views of the same document:

- **By node** (the default): the list of the nodes in the order they run, an editor for the open
  node, and its properties. A script is edited as shell code; a command, which runs with no
  shell, as a form. Two nodes can be open side by side, as in an IDE.
  To change what a node waits for, drag it in the list onto that node: the list follows the
  graph, so a drop sets the dependencies instead of a position. Alt keeps the other ones.
  The list and the properties each have a button in the tab bar of the nodes to hide them. They
  hide themselves when the view is too narrow for three columns, and a click on the button wins
  over the width for the rest of the visit. A handle between two panels resizes them, also
  between the two open nodes; drag a panel under its minimum and it closes.
- **Full document**: the JSON text, as it is saved, to copy a whole pipeline or paste one.

The nodes are views, not files: every edit goes back to the one document, as the blueprint does,
and the document stays what is saved. A document that does not parse has no nodes to show, so
the tab shows its text until it is fixed.

A node has one draft (`node-drafts.state.svelte.ts`), shared by the panes that show it and by its
properties: two drafts of one node would each write their own copy and undo the other's edits.
The draft is built again only when the document changes the node from elsewhere.

The script side is CodeMirror 6, mounted with the `renderCodeMirror` attachment of `@scylla/ui`. `pipeline-document.state.svelte.ts` holds `script` and `initialScript`: the draft text
and the baseline for the dirty check. That is UI state hosted in a ViewModel, and it stays there
— the *saved* pipeline stays in TanStack Query.

CodeMirror is the clearest legitimate use of Svelte `$effect` in this module: it's a system
outside the framework that has to be synchronized imperatively. That licence stops at the
editor's edge: the rest of the module derives during render with Runes.

## Starters: a pipeline for a common case

A tester of the first review said that each feature worked, but did not see in which project a
CI/CD service helps. A new pipeline can thus start from one of 3 common cases: run the tests at
each push, build and push a Docker image, deploy an app. A starter is a real pipeline of the
editor, with the nodes and their scripts: the user fills the values (the image, the server) and
adds the secrets that its env names. The starters are a table of the domain, not a call to the
server: the create API already takes the nodes. It takes no trigger, so the tests starter opens
the form of a push trigger after Create. The welcome dialog shows the same 3 cases, in the same
order, and the empty list, the search bar and the header of the create page open them.

## The library of fragments

A fragment is some nodes of a pipeline, saved in the library of the workspace. In the blueprint,
a box selection of nodes (the **Select** button of the toolbar, or Shift and a drag) is saved
with **Save to library**, and so is one node, also from its inspector. The dialog detects the
variables of the nodes, which become the parameters of the fragment, and puts one block in place
of the nodes.
The **Library** tab of the palette inserts a fragment on a link or in empty space, and asks for a
secret that has no value.

A pipeline links one version of a fragment. A new version is proposed on the canvas and in the
side panel, never forced: the pipeline takes it or stays. A block can also be detached, and its
nodes become the pipeline's own. Only the author and the admins publish a version. The library
page lists the fragments, with a search, the tags and the favorites; the page of a fragment shows
its nodes, its parameters, its versions and the pipelines that use it, and **Use in a pipeline**
opens one.

The **Community** tab holds the fragments taken from the [marketplace](../marketplace/README.md).
A **linked** fragment is read only: a new version of its publisher shows what it changes and
which pipelines keep their own values, and an admin accepts it into the library or skips it.
A **fork** belongs to the workspace and only shows the next release of its publisher. The other
way, a fragment of the workspace goes public from its page, as `@workspace/name`, after checks on
its defaults and nodes; its page then follows its installs and the versions other organizations
use.

The library is on the server (`FragmentService` of the core), and the marketplace is a service
that Scylla hosts. The document of a pipeline stays plain nodes: what makes a block is a
`FragmentLink`, saved with the nodes. A block has no port: what leaves it leaves from its last
nodes.

## Conditional nodes

A pipeline can choose its path at run time, as in n8n. A **switch** checks its cases and opens a
port; an **If** is a switch with the case `true` and `otherwise: false`. A **merge** joins
branches again. A node that runs a step can send its failure to an **error** port. The backend
decides what runs (`DECISIONS.md` of the server, "Conditional nodes"); the editor lets an author
build them on the canvas, in the inspector and in the JSON tab.

A need names a node and, as an option, one of its ports. On the canvas a port is a handle: an edge
that leaves from it is a need on that port, so the graph stays the only picture of the needs and
no list of links lives beside it. The handles of a switch are its ports, in the order of the cases,
because the order is the order in which the runner checks them.

The error output of a node has no field on the server: a need on `error` is what exists. The
toggle in the inspector only shows the handle, so that there is something to link from; it lasts
for the visit. Turned off, it removes the links of the port, with an "Undo", like a case that goes.

The checks of the server on a switch and on the needs are in the domain, as the other rules: the
canvas, the list and the inspector show them on the node, and a save sends nothing that the
server refuses for them.

## The rules live in the domain

The server refuses a whole pipeline for one node id it does not accept. That rule, and the
others on a pipeline, are in `domain/`: the rule of an id or a name on its value object, what
concerns one node on the node, and the graph of the nodes on the pipeline, which is their root.
They are plain functions on plain data, so the editor states and the query cache hold the data as
it is. A save goes through `SavePipelineUseCase`, which applies the rules before it calls the
server: whatever page saves a pipeline, the rule holds. The JSON text of the editor is not a
rule of the domain: the server never sees it, so its format stays in `presentation/`.

## The presentation, sorted by role

`ui/` holds Svelte only: the components, their states, and the code that drives a component.
What a view shows is computed by presenters (`presenters/`), from the data of the domain: the
rows of the node list, the summary of a node, the layout of the graph. The conversions of a view
format are mappers (`mappers/`), and the texts are in `messages/`. These are plain TypeScript,
tested without a component, and they never import `ui/`: the folder of a file says what it does.

## Owning the jobs route

`/:org/projects/:projectId/pipelines/:pipelineId/jobs` is declared by **this** module, not by
[jobs](../jobs/README.md), even though it shows a jobs table.

The reason is the Run button. Running is a pipeline operation. If `jobs` owned the route it
would need a pipeline mutation, which means importing `pipeline` for a concern that isn't its
own. Instead `PipelineJobsPage` wraps `JobsPage` — imported from `jobs`'s public API — and
supplies the Run action itself. `jobs` exports the page as a loader (`loadJobsPage`), and this
is its single consumer.

## Cache coordination

`PIPELINES_QUERY_KEY`, `WORKSPACE_PIPELINES_QUERY_KEY` and `PIPELINES_QUERY_ROOT` are part of
the public API so other modules invalidate exactly what this one reads.

Running a pipeline is the interesting case: it creates a *job*, so `createRunPipeline` invalidates
the jobs keys as well as its own. That cross-module invalidation only works because both modules
export their key factories instead of writing arrays inline.

## Routes

| Path | Permission | What |
|---|---|---|
| project index | `LIST_PIPELINES_BY_PROJECT` | the pipeline dashboard |
| `create` | `CREATE_PIPELINE` | new pipeline, blank or from a starter (`?starter=`) |
| `edit/:pipelineId` | `UPDATE_PIPELINE` | editor |
| `pipelines/:pipelineId` | `READ_PIPELINE` | a file pipeline, read only |
| `pipelines/:pipelineId/jobs` | `LIST_JOBS_BY_PIPELINE` | runs, with Run |
| `library` (workspace) | `LIST_PIPELINES_BY_WORKSPACE` | the fragments of the workspace |
| `library/:fragmentId` (workspace) | `LIST_PIPELINES_BY_WORKSPACE` | one fragment |

One sidebar entry, Library. Pipelines *are* the project, reached by entering one.

## Related modules

- [jobs](../jobs/README.md) — what a run produces.
- [triggers](../triggers/README.md) — what starts a run without a human. It fills the zones of
  the start node (`pipelinePoints`): a count, and the panel of the triggers.
- [secret](../secret/README.md) — values injected into a run.
- [project](../project/README.md) — the owning scope.
- [marketplace](../marketplace/README.md) — templates to start from.
