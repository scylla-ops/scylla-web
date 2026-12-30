# `@scylla/core` — agent guide

What starts the application: it loads the extensions, compiles their routes, runs the router,
and renders the shell (sidebars, top bar and breadcrumbs). It knows no
business: no workspace, no permission enum, no backend.

**Package** `packages/core` · entry `@scylla/core` · **no router library**

## Import rules

- May import `@scylla/core-sdk` and `@scylla/ui` only (`core-knows-no-extension`, error).
  **Never an extension, never an extension SDK.**
- Only `apps/web` imports `@scylla/core` (`extension-uses-sdks` forbids it to extensions).
  An extension reaches the core through `@scylla/core-sdk`.

## Public API — `index.ts`

```typescript
startCore({ extensions, target })    loads the extensions, installs the app-wide state, mounts the app
loadExtensions(classes)              @Extension classes -> LoadedApp (router config, shell config, DI, catalogs, widget injections)
mergeWidgetInjections(extensions, can)  the widget-injection half of loadExtensions, exposed for test/render.ts
compileRoutes(config)                AppRouterConfig -> the flat RouteTable
createAppRouter(config)              compiles the routes, returns the AppNavigator
setShellConfig                       for the app-level tests
RouterView                           for the app-level tests: the pages of the real routes, with the
                                     layout and the guard that the test gives
type AppRouterConfig, CompiledRoute, RouteTable, LoadedApp, StartOptions
```

## Layout

```
src/
  index.ts  start-core.ts  App.svelte          RouterView, the `appOverlays` of the modules, Toaster
  loader/load-extensions.ts                    checks and merges the extensions
  loader/merge-widget-injections.ts            widget injections: owners, dependencies, conflicts, order (pure)
  query/query-client.ts                        createAppQueryClient(handlers, retryPolicies)
  routing/
    compilation/                               declarations -> data, pure functions (node tests)
      route-path.ts                            split, join, key, prefix, specificity, fillPath,
                                               fillTarget (the parameters of a redirect)
      flatten-routes.ts                        flattenModuleRoutes = unfoldRoutes + mergeSamePath
      compile-routes.ts                        compileRoutes, AppRouterConfig, mountPath
      nav-entries.ts                           navEntriesFor
    runtime/                                   location, matchRoute, route state, createAppRouter
    view/RouterView/                           RouterView, RoutePage, RouteEntry (+ the error
                                               boundary of a page, route-entry.messages.ts)
  shell/
    ShellFrame/                                the sidebars + top bar around the pages of a `shell` mount,
                                               or SpaceFrame for a page in a space
    SpaceFrame/                                the frame of a space: its title, its trail and `bar` above one column of
                                               its links, with the `sidebarFooter`, and the page
    AppSidebar/                                the sidebars, built from the nav entries
                                               DoubleSidebar: Rail (with the brand cell at its top), SecondSidebar
                                               (nav-rail.ts: the rail of the sections, `trailSourceOf`: where
                                               the trail of the top bar starts,
                                               rail-tile.attachments.svelte.ts: the tile of the active row,
                                               shown-sidebar.state.svelte.ts: what the double sidebar shows,
                                               for the top bar of the same frame)
                                               SecondSidebarHandle: the edge that the user moves
                                               (second-sidebar-width.state.svelte.ts: the width, its limits, the drag,
                                               second-sidebar-handle.attachments.ts: the drag and the keys)
                                               Below `md`, the sheet: NavMain, where a NavGroup folds its links
                                               (nav-groups.state.svelte.ts keeps which groups are open),
                                               and SheetModuleLinks: the links of the modules
    TopBar/                                    the trail (the icon of the rail item, the entity, the row, the
                                               route crumbs below the row; the same on a phone), the share
                                               button of a page with `share`, and `topBarEnd`
                                               (ShellBreadcrumbs, with the skeleton of the trail; breadcrumbs.ts:
                                               `trailFor`; trail-fold.ts: `foldTrail`, the steps of the fold
                                               button, with its state and its measure; SidebarTrigger on a
                                               phone only)
    shell-motion.ts                            SECTION_FADE_MS: the fade of a section and after the skeletons;
                                               RAIL_END_STEP, RAIL_FOOTER_STEP: the opening steps of the rail rows
    nav-links.ts                               the sidebar links for `navLinks` of the SDK
    shell-config.ts                            ShellConfig, set once by startCore
  locales/                                     the catalog of the shell (tests excluded)
```

## Start-up — `startCore`

1. `loadExtensions` reads the `@Extension` of each class and checks it (below).
2. The catalogs are registered (the core's, then each extension's), the DI registry, the
   widget injection registry (`setWidgetInjectionRegistry`), the installed extensions
   (`setInstalledExtensions`), the query client (after `queryClient.mount()`) and the shell config
   are installed.
3. `initializeAppLocale()` — before the first render, so no frame shows untranslated text.
4. `keepFocusInView(document)` (`@scylla/ui`): the one listener that brings a control whole into
   view when a navigation key gives it the focus. It covers each scroller of the app: no part of
   the shell installs it again. `keepFocusInPage(document)`, beside it, gives the focus of a control
   that goes away to a near place of the page.
5. `setAppNavigator(createAppRouter(app.router))`, then `mount(App)`.

## `loadExtensions` — what it merges, what it refuses

It merges, from all the modules of all the extensions: the mounts, the nav sections, the
routes, the shell contributions, the query error handlers, the query retry policies, the DI registry (by module id).
It **throws**, at start-up and in `apps/web`'s conformance test, on:

- two extensions, modules, mounts or nav sections with the same id;
- a dependency that is not loaded, or extensions that depend on each other;
- a second `access` policy or a second `fallback` page; no `fallback` page at all;
- a sidebar link whose `nav.section` no module declares;
- a mount whose `space` names no nav section with `space`;
- a class without `@Extension`.

Load order: an extension comes after its `dependencies`, else in list order. Registration
order decides sidebar and route order within a section (after `NavLink.order`).

**`mergeWidgetInjections` does the same job for `widgetInjections`**, called from inside
`loadExtensions`. It reads the `points` of every module: a point's owner is the module that
lists it, and its name is `<module id>.<key>`. It names each injection `<extension id>/<key>`
(unique by construction) and **throws** on: a point that two modules list; a change on a point
that no loaded module lists; a change on an extension's point that the contributor does not
list in `dependencies` (a change on the contributor's own point needs none). Then it calls
`buildWidgetInjectionRegistry` (`@scylla/core-sdk`), which keeps the order and **throws** on two
injections that `replace` the same zone, or two that override the same message (found by its
descriptor). Every message names the injections, e.g. `acme-auth/SignUpLinkWidgetInjection`.
The text overrides go to `t()` through `setWidgetInjectionRegistry`, which installs them with
`setMessageOverrides` (`@scylla/ui/i18n`). It is exported from `@scylla/core`'s barrel so
`packages/core/src/loader/__test__/merge-widget-injections.test.ts` can reach it through the
package's public API. **`test/render.ts`'s `withWidgetInjections` does not call it** — it
wraps `installWidgetInjectionsForTest` (`@scylla/core-sdk`): the same registry builder and
conflict checks, with no owner/dependency check: a test installs only the injections it
checks, without the extensions that own their points.

## The compilation

`compileRoutes` turns the declarations into a flat table:

1. **`unfoldRoutes`** — each tree becomes a list. A child gets the path of its parents.
2. **`mergeSamePath`** — the routes on the same mount and path become one route. Parameter
   names do not count (`:id` = `:userId`). This is how two modules share a path without an
   import.
3. **`placeInMount`** — each route gets the path of its mount in front of its own.
4. **`trailOf`** — the crumbs of a page are the crumbs of each path that its path starts with.
5. **`bySpecificity`** — a static segment before a parameter, so `/login` matches before
   `/:workspaceSlug`.

It **throws** when two declarations of one path set the same field; a route has a `page` and a
`redirect`; a route has a `permission` or a `nav` but no `page`; two mounts put a page on one
URL; a route names a mount that no module declares; a route declares a `permission` and no
module gives an access policy.

## Mounts, shell and guard

- A mount is data a module declares (`ScyllaModule.mounts`): `parent`, `path`, `wrapper`,
  `breadcrumb`, `space`, and on a root mount `layout` and `shell`.
- A `redirect` with a `:name` segment gets the value of that parameter of the route
  (`fillTarget`): `{ path: ':page', redirect: '/admin/:page' }` keeps the page of an old link.
- Render order of a page: **layout** (e.g. an auth gate) → **`ShellFrame`** when the root mount
  has `shell: true` → **wrappers**, outermost first → **the access policy's `guard`** when the
  route has a `permission` → the page. A root mount with neither `layout` nor `shell` renders
  its pages alone (e.g. `/login`); the others animate.
- A sidebar link opens `fillPath(entry.pattern, params)`: the mount path and the route path,
  with the parameters of the current route and the `linkParams` of the modules. A link whose
  parameters cannot be filled is hidden.

## Rules that follow from the design

- **`startCore` calls `queryClient.mount()`.** The app has no `QueryClientProvider`, the component
  that makes this call in other apps. Without it, no query refetches on a focus or on a reconnect.
  One focus refetches each active query that is stale, and most queries have `staleTime` 0.
- **A focus is a `visibilitychange` event.** A change of tab and a window that shows again are a
  focus. A click between two visible windows is not, because TanStack Query does not read the
  `focus` event of the window.
- **`mount()` also starts `onlineManager`.** After an `offline` event, a query or a mutation pauses
  and does not fail. It continues after the `online` event. A page with no data stays on its
  skeleton during this time.
- **`createAppQueryClient` tells the handlers when a failure is `repeated`.** A query that failed
  at its last fetch gets `repeated: true` until it has a success. During an outage, each focus and
  each poll fails again: a handler must not tell the user each time. A first load with no flag does
  not count: it gets no toast, and a place can be silent, so the next place that wants the toast
  (`toastsLoadError`) gets it.
- **The router takes each link of the same origin, with no page load.** A link to a path that the
  server serves must have `rel="external"`, or the browser never calls the server. The compiled
  build has the same origin as the API, so this failure does not show on a Vite dev server, where
  the API has another origin.
- **A page can hold a leave** (`guardLeave` of the SDK). The router asks the guard before a
  navigation of the user: `navigate`, a click on a link, back and forward. A redirect (`replace`)
  and a change of the query only are never held. Back and forward change the URL before the
  router knows: a held one puts the URL of the page back, and the guard's `leave` opens the target
  as a new entry. Tests: `runtime/__test__/leave-guard.test.ts`.
- **`RouteEntry` reads the route once, when it mounts.** The page transition keeps the old page
  on screen for its exit animation; `RoutePage` mounts a new `RouteEntry` for each pathname.
- **A page mounts in a new `{#key}`.** Without it, the `{#await}` of the import is the block of
  the parts at the top of the page, and their `in:` transitions play at the first paint. The
  test "plays no enter transition of a part of the page at its first paint" fails without it.
- **A change of pathname mounts the page again, with its wrappers.** A change of the query
  string does not, nor a change of an `inPageParams` param. A child route that adds that param to
  a parent with the same `page` keeps the page too (`changelog` and `changelog/:version`):
  `RoutePage` keys the page by its loader and the URL less those params.
- **A page that fails, fails alone.** `RouteEntry` renders the page inside a `<svelte:boundary>`,
  and its `{#await}` has a `:catch`: a render that throws and a chunk that cannot be loaded both
  show an error in place with a "Try again" button (`route-entry.messages.ts`), which resets the
  boundary or imports the page again. The new import runs out of the `{#await}`: the error state
  stays in place with a busy button, and the page replaces it only on success. The layout, the
  shell and the wrappers stay, and the error goes to the console. A redirect and the guard are outside both.
  The first import starts only when the `{#await}` reads it: a guard that shows no page imports
  nothing, and each rejection has a handler. An import that starts before the `{#await}` and
  rejects after the entry is gone is an unhandled rejection (the whole suite of Vitest fails).
- **Route parameters arrive as props**, on the page and on each wrapper (`params`).
- **`permission` is declared once.** The guard and the sidebar read the same value. Never also
  wrap a page in the guard component.
- **The shell renders, it does not decide.** Every link comes from the `nav` of a route, every
  section from `navSections`, every part of the frame from a module's `shell`. No business
  word appears in `shell/`.
- **The landmarks of the frame.** The first control of the frame is the link "Skip to content": it
  moves the focus to the scroll area (`id="main-content"`). `PageTransition` gives the one `<main>`
  of the page; `SidebarInset` is a `<div>`, so the `<header>` of the top bar stays outside `<main>`.
  Do not add a second `<main>`. The rail is a `nav` with the name "Sections". The second sidebar
  is a `nav` with the name of its section, or a `complementary` region when a module gives its panel.
  It is one element whose `role` changes: a different element would stop its fades.
- **The frame keeps free the band that an overlay covers.** `ShellFrame` sets the largest
  `shell.bottomInset` in `--shell-bottom-inset` on its scroll area, and the bottom padding of
  this area is at least that value. With no such overlay, it stays 8 px (32 px from `md`). The
  same value is its scroll padding at the bottom: a control that the keyboard scrolls into view
  stops above the band. The
  rule for the pages is in `packages/ui/AGENTS.md`.
- **A page with `share` has the share button in the top bar**, between the crumbs and the parts
  of `topBarEnd` (`ShareLinkButton` of `@scylla/ui`). `share` is on that page only: a child
  route declares its own. `share: true` gives the address of the page, with its query and its
  hash; `share: { url }` gives another link, or `null` to hide the button. The second line of the
  toast is `shareHint` of the last module that gives it. A space has no button.
- **The trail of the top bar is `[root] › entity › page › deeper levels`** (`trailFor` of
  `breadcrumbs.ts`, from `trailSourceOf` of `nav-rail.ts`). One rule for a wide screen and a phone:
  - root: the rail item of the URL, a link to its first page. With an icon (`RailItem.icon`, or
    `NavSectionDefinition.icon` for a section with `noRailItem`), a 24 px link with the glyph, a
    `sr-only` title and a `Tooltip` with the title; with no icon, a text crumb;
  - entity: only for a section with `within` (a project). The title of the second sidebar, a link
    to the first page of the section, with the icon of `shell.trailEntityIcons` (same key as the
    section). An entry that gives `undefined` holds a `Skeleton` of the same 16 px box;
  - page: the row that the second sidebar selects. No page crumb when the row has the title of
    the root (the Library): the root is then the current crumb, not a link. A panel: the name that
    it gives (`shell.secondSidebarPanelCrumbs`); while the name is not known, the root alone, as a
    link;
  - deeper levels: the route crumbs below the page of the row, by segments. The route crumbs above
    the row never show. With no row, the route crumbs after the last one with the text of the
    entity or of the root.
  A crumb gives one name (`Crumb.label`). `tooltip` shows in a `Tooltip`, and the crumb then has no
  `title`. `replacesParent` takes the place of the route crumb before it (the connect step of a
  runner). A page with no rail item has no trail.
  Known limit: the selected row is found by a prefix of the URL (`activePageOf`, the rule of the
  sidebar), and the route crumbs below it by segments (`isBelow` of `breadcrumbs.ts`). A page
  `/acme/runners-archive` with no row of its own selects the row of `/acme/runners`, and no route
  crumb is below it: the top bar shows the row alone. No pair of routes of today has this
  shape. A fix goes in `isNavItemActive`, as a separate task, because it also changes the
  selected row of the sidebar.
  A page can have no crumb: the top bar keeps its height, and its end does not move. The crumbs
  do not change when the rail opens. With no double sidebar (a phone), `TopBar` builds the same
  source from the nav model (`secondSidebarFor`, `trailSourceOf`). `DoubleSidebar` gives what it
  shows to the top bar (`createShownSidebar` of `ShellFrame`), because it creates the sources of
  the links of the modules one time: the top bar does not create them again.
  Motion: a crumb that comes on a navigation fades in with the separator before it (`fade`,
  `SECTION_FADE_MS`, 0 with reduced motion). The key of a crumb is its kind, its link and its label:
  a crumb that stays does not play. A crumb that goes leaves at once. The icon of the entity fades
  in over its skeleton.
- **The frame fades in after its skeletons.** While the access is not ready, a wide screen shows
  skeletons in place of the rows of the rail, of the content of the second sidebar and of the
  crumbs. When it is ready, the three fade in together (`fade`, `SECTION_FADE_MS`). A local
  transition of Svelte plays only when its own block changes. Thus: the skeleton and the `nav` of
  the crumbs are one `{#if}` chain in `ShellBreadcrumbs` (do not move the skeleton to `TopBar`);
  the second sidebar has one `{#key sectionFadeKey(…)}` around all its states, out of its `{#if}`
  chain; the rows of the rail are in a `{#key ready}`. No fade at the first paint and none with
  reduced motion. A space and the sheet of a phone (`untitled`) have no fade after the skeleton:
  their key is the id of the section only. A change of section, also between a panel and a list
  of links, has the same fade. This fade is opacity only: the frame does not use `in:enter` of
  `packages/ui/AGENTS.md` for the content that replaces a skeleton, because its rise of 4 px moves
  the title of the second sidebar off the line of the top bar.
- **A long word in a page breaks** (`wrap-break-word` on the scroll area of `ShellFrame`). It does not
  make a grid or a flex row smaller: a column needs `grid-cols-1` or `min-w-0` too. The spec
  `e2e/page-width.e2e.ts` opens the pages with names of one long word.
- **The crumbs stay on one line, always in the bar.** The top bar has a fixed height, so a second
  line goes out of the window. A label is at most `max-w-48`, with an ellipsis. When the full path
  does not fit, the crumbs go into a fold button (`Ellipsis`, 24 px, a `DropdownMenu` of links in
  path order) by the first step that fits (`foldTrail` of `trail-fold.ts`), with no tolerance: a
  path that is 0.3 px too wide folds, thus no label is cut by a fraction. The steps: the crumbs
  after the root, one at a time, until the last two show; then the current crumb alone after the
  root; then the root goes into the menu too, only when the button is already in the row (three
  crumbs or more: with two, the icon root and the button have the same width); then the current
  crumb is cut (`min-w-0`, `truncate`); then, when the cut crumb gets less than 32 px
  (`MIN_CUT_CURRENT_PX`) and less than its full width, the row is the button alone, with no
  separator, and the current level is the last item of the menu (`aria-current="page"`, not a
  link). A row of 0 px is the same case. A trail with no root (a space) has no step that keeps
  the root. On a phone, a trail of more than two levels always has the button: "Copy link" is the
  last item of its menu, and the top bar shows no share button. The button is one item of the row, with its own separator, at the place of the first
  hidden crumb. The row has one button at most (`trailEntries`): a crumb between two hidden ones
  goes into it too. `measureTrailFold` (`trail-fold.attachments.svelte.ts`) reads a hidden copy
  of the full row in the `nav` (`aria-hidden`, `inert`, `invisible absolute`, `w-max`): the width
  of each crumb `li`, of a separator, of the button, and the width of the row. It measures again
  after each new trail and when the row or the copy changes its size. With no layout (jsdom: the
  crumbs of the copy have no width) the full path shows. A change of step has no motion:
  `createTrailFold` keeps the fold by the keys of the hidden crumbs, and an item that mounts when
  only the fold changed has a fade of 0. A label that changes in a hidden run (a name that comes
  after the first measure) thus has a key that the fold does not know until the next measure.
  When the button goes while its menu is open (a resize), `keepFoldFocus` gives the focus to the
  new button, else to the crumb of the first level of the menu, not to `body`. Each text that can
  be cut has a `title` with the full text, unless the crumb has a `tooltip`. Each `li` is a flex
  row: the link of a text crumb holds the icon of the entity and the label.
- A sidebar link carries `data-nav-url` (its path in the mount): code outside the core can point
  at a link without knowing its title. A rail item carries the URL of its first page, and
  `data-nav-group` when it comes from a group.
- **A space is a frame apart, for the pages of one section.** A nav section with `space` names
  a space, and a mount with `space: '<section id>'` puts its pages and the pages of its child
  mounts in it (`CompiledRoute.space`). `ShellFrame` then renders `SpaceFrame`: no rail, no brand
  and no `topBarEnd`. A top bar of `h-17` has the icon and the title of the section in
  a cell as wide as the column (`w-64`), and the trail and the `bar` of the section in the rest.
  The trail of a space has no root (`TrailSource.rootHidden`): the title of the space is the start
  point, as plain text. It starts with the page that the column selects (alone on a list page,
  `Users`; then the route crumbs below it, `Users › <name>`), in `min-w-0 flex-1` before the `bar`.
  A page with the title of the space keeps its crumb. A phone has no trail in a space. Below it, one
  column of `w-64` shows all the links of the section, with their headings and no title, and the
  `sidebarFooter` of the modules below a line. The column cannot be resized. On a phone, the cell
  has the trigger of the sheet, and the sheet shows the links of the section only.
- **A heading goes to the next link that the person sees.** When the first link of a run under a
  heading is hidden (a permission, a parameter), the next link of the run shows the heading. A
  run with no link to show has no heading.
- **The rail shows the sections, the second sidebar shows the pages of one.** Each `NavGroup` and
  each link without a group is one rail item. A section with `railItem` is one item at the end. A
  section with `within` has no item: it replaces the pages of that item while the URL fills its
  parameters. A section with `noRailItem` has no row: a part of an extension opens it, and the
  second sidebar shows its links while the URL is on one of them. A page alone in its section still
  gets a `NavGroup`: the group names the section, the link names the page.
- **The second sidebar of a section with `within` has a row back to the list** (`SecondSidebarContent.back`,
  set by `secondSidebarFor`): the first page of the rail item ("All projects") with `ChevronLeft`,
  the first row of the list, 6 px apart from the pages (`mb-1.5`). It is not in `pages`, thus it is
  never the selected row. It has no `data-nav-url` and no `navBadge`: a tour and a badge find the
  row of the list itself, not this copy. The sheet of a phone has no row back: its nav shows the list.
- **One route can have several links.** `nav` takes a list, and each link fills a parameter of the
  route with `params`. The page stays one route: with `inPageParams`, a click on a link keeps it
  mounted. A link with `danger` is apart from the links before it, and it stays red when it is the
  current one. A link with `heading` has this title above it, in the second sidebar and in the
  sheet of a phone. The title also covers the links after it, up to the next heading. A link with
  `inCommandBar: false` is in the sidebar only: use it for a filter of a list, not for a page.
- **A link with `action` has a "+" at the end of its row** (`NavLink.action`, `NavRowAction.svelte`),
  in the second sidebar and in the sheet of a phone. It is beside the button of the row, because a
  button cannot hold a button, and the row keeps its room free (`pr-8`, `pr-11` on a phone). On a
  mouse screen it shows on hover and focus. With no permission, there is no "+". The row back to
  the list has none. `data-nav-url` stays on the button of the row.
- **A module can add links of data to the second sidebar** (`shell.secondSidebarLinks`, e.g. the
  projects under "All projects"). They come after the pages, apart from them, and they look and
  open like the pages (`withModuleLinks`). Only the first link is apart, unless a link sets `apart`
  (the dashboards set `false`, and `true` on "New dashboard"). `DoubleSidebar` calls each source once, when it mounts,
  thus a source can create a query: read it only while `shown` is the id of its item. The sheet of a
  phone shows them too, with the search field: `SheetModuleLinks` calls the sources once more and
  shows the links of the item of the URL in a card after its section (`sheetHolderOf`). The sheet
  selects one link: the page, or the module link when it is on this link (`activePage` of
  `AppSidebar`). A link can
  have a `section` (`SecondSidebarSection`: a key, a title,
  a pin `icon` or a folder `color`, `folded`, `onToggle`, an `action`): the next links of one section
  show under its title, which folds them (`morphHeight`, as the sections of the projects page)
  and shows their number while they are folded (`pageRuns`). The module keeps the folded state. An `action` (`{ label, href }`) is a "+"
  at the end of the title, e.g. a new project in this group: on a mouse screen it shows on hover and
  focus. The module gives it only to a person who can do it. A link can have one `status`
  (`running`, `pending` or `failed`): the `StatusShape` of the jobs, with its accessible name. A
  folded section keeps a smaller shape for each tone of its hidden links, a failure first, then a
  job that runs, then a job that waits, named with the links (`sectionMarks`). A mark grows in and out with `swapIn`/`swapOut`.
- **A module can add a search field to the second sidebar** (`shell.secondSidebarSearch`, same
  call as `secondSidebarLinks`). It sits between the title and the links. The module keeps the
  value and filters its own links. It returns `undefined` while it has no field.
- **A module can replace the second sidebar of a rail item** (`shell.secondSidebarPanels`, keyed
  by the id of the rail item, e.g. the controls of the dashboard). The panel replaces the title
  and the links. The panel draws its own title in a row of 68 px (`h-17`, `px-4`), on the line of
  the top bar. It names its selected row for the crumbs with `shell.secondSidebarPanelCrumbs`,
  with the same key. The sheet of a phone still shows the links.
- **The sheet of a phone shows a section with `noRailItem` on its pages only** (`sheetSections`).
  A click on a link closes the sheet. `NavMain` does this, because a link that changes only an
  in-page param mounts nothing.
- **The double sidebar is darker than the page, from the top of the window.** The rail has
  `bg-rail` and the second sidebar `bg-second-sidebar`. The tokens are in `@scylla/ui/styles.css`,
  for each theme. Do not give them `bg-background`. The brand cell has no background of its own.
- **The brand is the first cell of the rail** (`data-slot="sidebar-brand"`, 56 x 68 px). It is
  always there, also while the access policy is not ready and with no `brand` contribution, so
  the rows stay at their place. The `brand` contribution gets no prop: it follows the open state
  of the rail through the `group` data attributes and `SIDEBAR_FADE`. The empty part of the cell
  is not a part of the bar.
- **The labels of the rail open in a cascade, and close together** (`SIDEBAR_FADE` of
  `@scylla/ui`, see its `AGENTS.md`). `Rail` gives each label its step in `--rail-step`: the
  brand none (step 0), the main rows 1, 2, 3… from the top, the end rows `RAIL_END_STEP` (1), and
  the wrapper of the footers `RAIL_FOOTER_STEP` (2, in `shell-motion.ts`). A custom property
  inherits, thus a part of a footer gets its step with no code. The width of the rail does not
  change: only the opacity and the translate of the labels move.
- **A label of the rail keeps its width of the open rail while the rail moves.** The row grows and
  shrinks with the rail, but its label does not shrink with it: the edge of the rail cuts the
  text, and the text never changes to an ellipsis during the motion. Only a title that is longer
  than the open row gets the ellipsis. The list of the main rows, the list of the end rows and the
  wrapper of the footers are a container named `rail` (`@container/rail`). The label reads the
  width of its list (`100cqw`) less the parts of the row before and after it. Out of its row, the
  label takes no pointer (`pointer-events-none`), thus a click beside a row of the closed rail
  still does nothing. A part of a footer uses the same width only in the rail, with the
  `@min-[0px]/rail:` variant (`NavUser` of scylla-base): the sheet of a phone and a space have no
  `rail` container.
- **The list of the main rows of the rail has `-m-1 p-1`.** The list scrolls, thus it clips: the
  padding keeps the focus ring of a row whole, and `100cqw` reads the content box, which does not
  change. The separator is as high as the window: its ring is inset (`focus-visible:ring-inset`).
- **One light line marks the right edge of the double sidebar**, from the top to the bottom: on
  the second sidebar, or on the open rail that covers it. All these parts have
  `sidebar-border`, the open and the closed rail too. The handle shows its line only on a hover, a
  focus or a drag, thus it does not hide this line.
- **One light line goes below the top bar only** (`border`). It starts at the right line of the
  double sidebar and meets it in a T. No horizontal line is in the rail or in the second sidebar.
- **The title of the second sidebar is on the line of the top bar**: a cell of 68 px (`h-17`),
  then `pt-2`, so the first link is at the height of the first rail row. `untitled` (a space, the
  sheet of a phone) only removes the cell.
- **Do not give the lines of the shell `input`.** Its contrast is much higher than the contrast of
  `border`, thus a 1 px line of `input` looks thick. Version 0.7.0 tried it and removed it.
- **The rail does not move the page.** It has a fixed slot of 56px and it opens in an absolute
  layer, by a CSS transition of its width, so the page has no layout work and a second click in
  the middle reverses it from where it is. The open rail has the width of the slot and the second
  sidebar, to the right edge of the second sidebar: at each width it covers all the second sidebar, and
  never the page. Inside it, the rows keep the width of the open rail while it moves.
- **A closed rail shows only the icons, thus a row has a tooltip with its title.** The tooltip
  shows while the pointer is on the row, and on a focus from the keyboard (`:focus-visible`,
  `ignoreNonKeyboardFocus`). A focus from a click does not open it, also when the window gives
  this focus back. The open rail shows the title in the row, thus it shows no tooltip: the
  tooltip is `disabled` while the rail is open. Only the content of a tooltip closes it when the
  pointer goes out, and the open rail has no content. Without `disabled`, each row that the
  pointer crosses on the open rail keeps its tooltip open, and the tooltip shows when the rail
  closes.
- **The tile of the active row fades and pops, it does not move along the rail.** Each row has
  its own tile (`data-slot="sidebar-rail-tile"`) on a hover layer, under the icon and the title.
  When the active row changes, the old tile shrinks to 75 % and fades out in 160 ms. The new tile
  starts at 56 %, fades in in 100 ms and grows on a spring (bounce 0.4, 500 ms) that goes a
  little past its size (`animateTile`, Web Animations). The class of the tile gives its end
  state, thus the first render has no motion. The hover layer stays 200 ms after the click,
  under the tile that grows, then fades out. The row has no `overflow-hidden`, because it must
  not cut the spring. With `prefers-reduced-motion`, the tile only fades in 150 ms, and the
  color of the icon changes in 150 ms.
- **Only the user opens the rail, and each other action closes it.** A hover or a focus does not
  open it. A click on the free room below the rows (`data-slot="sidebar-rail-space"`) or on the
  separator opens and closes it, and their cursor shows the direction: these two are "the bar".
  On the closed rail, a click between the rows, beside them, and at least 8 px above and below
  them does nothing and the cursor does not change: a click that misses a row by a few pixels does
  not open the rail. The separator is the way for the keyboard. On the open rail, each click that
  is not on the bar closes it: a row (it also opens its page), a gap between the
  rows, the logo, the empty part of the brand cell, a footer, the page. A press outside and Escape also close it. While
  one of its menus is open, the rail stays open: the click that opens the menu does not close it,
  and a choice in the menu closes the menu, then the rail. Thus `closeOnClick` reads the menus
  after the handlers of the click, in a microtask.
- **The user sets the width of the second sidebar, not of the rail.** The handle
  (`SecondSidebarHandle`) is on the right edge of the second sidebar, from the top to the bottom, and the page
  follows the width. A drag moves it, and a double click gives the default width. The handle has the
  `separator` role: the arrow keys move it by 16 px, Home and End go to the limits, and Enter gives
  the default width. It is not on a page with no second sidebar, not while the access policy is not
  ready, and not in the sheet of a phone.
- **The open rail has no handle.** It covers the second sidebar, and its edge is its separator: a
  click on it closes the rail, over the full height. The handle comes back when the rail closes.
  During a drag, the column has no transition (`width.dragging`), thus its edge stays on the
  pointer. Else the column eases its width in 200 ms: a key on the handle, and a page with no
  second sidebar.
- **The width is in pixels, thus `ResizablePaneGroup` does not fit.** Its sizes are percent of the
  group, thus a minimum in percent gives a different width for each window, and the group must
  also hold the page.
- **The width stays between 140 px and 400 px, and the default is 200 px.** At 140 px the open rail
  is 196 px wide: the logo link (124 px), the section titles and the headings fit on one line, and
  no English link is cut. Below this,
  the English links and then the titles are cut. A longer link, for example in French, is cut with an
  ellipsis, and its `title` gives the full text. At 200 px the longest link ("Exécutions en échec")
  has 14 px of free room. A resize above the default keeps 704 px for the page: a table of 640 px
  (`CARD_LAYOUT_WIDTH_PX`) and the padding of the page, thus it never turns a table into cards. A
  narrow window lowers the maximum, but never below the default. It does not change the stored
  width: a wider window gives this width back.
- **The width is for this browser only.** `localStorage` keeps it, under
  `scylla.shell.second-sidebar-width`. A drag writes it at its end, not at each move. A key writes
  it at each press. A blocked storage only forgets it.
- **A folding group never closes by itself** (in the sheet of a phone). It opens when the user goes to a page of its links.
  Only the user closes it, and it stays closed until the user opens it or goes to a page of its
  links. The open state is in memory, out of the sidebar, because a page with no shell unmounts
  the sidebar. A page load resets it. `AppSidebar` watches the pages, not `NavMain`: `NavMain`
  unmounts while the access policy is not ready.

## Tests

The core never sees a real permission: `routing/__test__/test-permission.fixture.ts` makes
opaque ones, and `TestGuard.fixture.svelte` stands in for an access policy. The catalog of the
core excludes `*.test.ts`, so the words of the tests do not reach the translators.

## Before done

`pnpm typecheck && pnpm test && pnpm lint && pnpm depcruise && pnpm depcruise:cycles && pnpm i18n:collisions`
— all clean.
