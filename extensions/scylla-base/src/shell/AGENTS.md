# `shell` (scylla-base) — agent guide

The Scylla frame around the pages: the list of feature modules, and `ShellModule` — the
mounts, the sidebar sections, the access policy, the shell parts and the error policy that
the core renders. The generic frame (sidebar, top bar, breadcrumbs, theme, language) is in
[`@scylla/core`](../../../../packages/core/AGENTS.md).

**Folder** `extensions/scylla-base/src/shell/`

## Import rules

- May import features — **through their `index.ts`** (`shell-uses-feature-api`, error). The one
  exception: `modules.ts` imports each `<feature>.module.ts` by path.
- **No feature may import `shell/`** (`no-feature-imports-the-shell`, error). If a feature
  seems to need something from here, it belongs in `shared/`, `@scylla/ui`, or the feature.
- The core never imports it: `ShellModule` reaches the core as a module of the extension.

## Layout

```
modules.ts                              THE list of feature modules, in sidebar order
shell.module.ts                         ShellModule: mounts, routes of the shell, nav sections,
                                        access, shell parts, onQueryError, onQueryRetry, fallback
__test__/feature-permissions.test.ts    conformance: features gate, shared queries check
__test__/destructive-actions.test.ts    conformance: an action that deletes, removes, revokes or
                                        disables has the destructive variant (`@scylla/ui`, "Destructive actions")
__test__/choice-cards.test.ts           conformance: a radio, a checkbox or a switch in a label is centered
                                        on the label, here and in `@scylla/ui` (`@scylla/ui`, "Rules that bite here")
__test__/dialog-family.test.ts          conformance: a `ScyllaDialog` takes its width from `size`, never from a
                                        `max-w-` class, here, in `@scylla/ui` and in the catalog; no `DialogContent`
                                        or `AlertDialogContent` by hand in the app; in a dialog, each button that
                                        closes it has `data-dialog-dismiss` (`NO_MARK`: the exceptions)
                                        (`@scylla/ui`, "A modal")
__test__/table-primitives.test.ts       conformance: no `<table>` by hand in the workspace; only `Table` and `DataTable`
                                        of `@scylla/ui` draw one (`@scylla/ui`, "A table that `DataTable` cannot express")
presentation/
  shell-params.ts                       breadcrumbParams, linkParams, shareHint (from the context store)
  admin-space.ts                        ADMIN_SECTION, ADMIN_PATH, isAdminPath, adminHome (the first admin link)
  report-query-error.ts                 the one error toast; on UNAUTHENTICATED `closeSession`, `loginPathBackTo` (login);
                                        on a conflict of a mutation, a warning toast and `invalidateQueries()`
  router/
    AppLayout.svelte                    layout of the `app` mount: AuthGuard + WorkspaceGate
    AuthGuard/                          hasSession: the pages, or /login; no answer: a retry view, not /login
                                        then loginQueries.terms: the terms step of login before the pages;
                                        its "Decline and delete my account" opens AccountDeletion of user
    PersonalLayout/                     layout of the `personal` mount: AuthGuard + a centered column, no gate
    WorkspaceSync.wrapper.svelte     URL slug → context store (workspace-sync.effect.svelte.ts)
    WorkspaceRedirect.wrapper.svelte `/` → the user's workspace (workspace-redirect.effect.svelte.ts)
    last-workspace.ts                   the key `last-workspace` of `platform/user-state`
    AdminRedirect.wrapper.svelte        `/admin` → its first page that the person may open
                                        (admin-redirect.effect.svelte.ts)
    AdminColumn.wrapper.svelte          wrapper of the `admin` mount: the full-width column of its pages
    ContextCleaner.wrapper.svelte       URL project → context store, drops stale project/pipeline context,
                                        names the pipeline of the URL (context-cleaner.effect.svelte.ts),
                                        gives the icon of the project to the trail (project-crumb.state.svelte.ts)
    NotFound/                           the fallback for a URL that no route matches: a text and a link to /. Inside a workspace
                                        (two segments or more) it shows in the layout and the shell, and syncs the workspace of the URL
                                        It has no session check: / goes through AuthGuard
  layout/
    shell.state.svelte.ts               workspaces query, permission sync, first workspace
    admin-exit.state.svelte.ts          the way out of the administration: label and href
                                        (rememberWorkspacePage, from WorkspaceSync)
    project-links.state.svelte.ts       projectLinks: the projects of the workspace after "All projects"
                                        (secondSidebarLinks), as the projects page shows them: the
                                        pins, each group with its folder color, then no group, in
                                        folding sections that share the closed sections of the page,
                                        and the status of a project: a job that runs, else a job
                                        that waits (pending), else a last job that failed. It
                                        reads them only while they show: 5 reads, none for each
                                        group or project. Each
                                        group and « No group » has a "+" (a new project there) for
                                        a person with CREATE_PROJECT
    whats-new.state.svelte.ts                 seen flags (reactive, key `whats-new-seen` of `platform/user-state`), markNavSeen,
                                              unseenRelease: `ANNOUNCED_RELEASE` while it is not dismissed, `LATEST_RELEASE`
                                              when the user opens it again (features/onboarding)
    whats-new.commands.ts                     "What's new" in the command bar, with the latest version
    ui/WorkspaceGate/                loading screen / first workspace / the pages
      FirstWorkspace.svelte          welcome screen when the user has no workspace
    ui/context-selector/                WorkspaceSelector: the switcher at the right end of the top bar (topBarEnd)
    ui/ShellBrand/                      the logo of the first cell of the rail (brand): a link to the dashboard of the active workspace.
                                        After a sign-in it hides until the mark of the arrival (features/login) lands on it
    language.commands.ts                the commands of the bar for the language
    user-preferences.ts                 the keys `theme` and `locale` of `platform/user-state`, chooseLocale
    ui/GlobalSearch/                    the button of the top bar and Ctrl K. It loads the bar at the first use and keeps the form that a command opens
    ui/CommandBar/                      the command bar: see "The command bar"
    ui/NotificationsMenu/               the bell of the top bar: the badge and the popover. The panel is in features/notifications
    ui/AdminBar/                        the bar of the administration (space.bar): the host, "Back to <workspace>"
    ui/NavUser/                         who is signed in (userQueries.me), Account, Help & tours, What's new (with the
                                        latest version: it opens the dialog), Legal and privacy
                                        (a submenu of the documents that are on, no entry while none is on; on a
                                        phone it opens under its entry), Cookie settings
                                        (while one tracker needs consent), Instance administration, or
                                        "Back to <workspace>" in the administration, Language, Sign out
                                        (sidebar footer); green on the rail while the URL is on the account or the help page
    ui/SessionLine/                     "Signed in as … · Account · Sign out", one centered line, outside the sidebar
    ui/NewBadge.svelte                  "New" pill of a sidebar link (navBadge), a dot with no room
    ui/WhatsNewDialog/                  first-launch release announcement: the highlights of the announced version,
                                        or of the latest one when opened again (HighlightCard), "All the
                                        release notes" (the page of features/onboarding) and
                                        "Got it". The link of a card closes the dialog, marks the highlight seen, then goes there
    ui/LaunchOverlays/                  THE overlay: the announcement first, then the onboarding tour
    ui/ConsentHost/                     over each page, public too (appOverlays): the banner and the cookie
                                        settings of `platform/consent`, while one tracker needs consent
    ui/layout.messages.ts               every message of the shell
locales/                                the shell's own catalog
```

## `modules.ts` — the only list

Adding a feature = add its `*.module.ts` to `modules`. **Registration order decides sidebar and
route order within a section** (after `NavLink.order`). Import the `*.module.ts`, never the
feature's `index.ts`: the barrel re-exports UI, and the manifest would pull every page into the
entry chunk. `module-declaration-is-private` enforces that no other module does the same.

## `ShellModule` — what Scylla adds to the core

```
mounts
  public         /                                        no layout, no guard
  app            /                                        layout AppLayout, shell: true
  personal       /                                        layout PersonalLayout (no shell, no workspace)
  workspace   /:workspaceSlug                       wrapper WorkspaceSyncWrapper
  access         /:workspaceSlug/access                crumb "Access"
  admin          /admin                                space instance, wrapper AdminColumnWrapper
  instance       /:workspaceSlug/instance              the old links only, no wrapper
  project        /:workspaceSlug/projects/:projectId   wrapper ContextCleanerWrapper, crumb "Project"
routes           app: / -> WorkspaceRedirectWrapper · workspace: (its root) -> 'dashboard' ·
                 admin: (its root) -> AdminRedirectWrapper · instance: each old path -> the same path in /admin
navSections      workspace, project (within projects, title: projectName), instance (railItem, space with AdminBar),
                 account and help (noRailItem: the user menu opens them; icons UserRound, LifeBuoy, as in the
                 menu), notifications (noRailItem: the bell opens it; icon Bell). The icon is the root of the trail
access           can / authorizationReady / RequirePermission, from @platform/authz
shell            brand ShellBrand · topBarEnd GlobalSearch, NotificationsMenu, WorkspaceSelector · sidebarFooter NavUser · overlays LaunchOverlays · navBadge NewBadge ·
                 onNavOpen markNavSeen · secondSidebarLinks projectLinks · breadcrumbParams ·
                 trailEntityIcons { project: projectCrumbIcon } · linkParams · shareHint (who can open a shared link)
onQueryError     reportQueryError
onQueryRetry     retryQueryError
fallback         NotFoundPage
```

**Never add a page here.** Adding a page is a change to one feature's `*.module.ts`. This file
changes only for a new mount, a new section or a new part of the shell.

## The command bar

`ui/CommandBar/`:

```
CommandBar.svelte                the dialog
CommandBarContent.svelte         the input, the chips, the rows, the status lines, the footer
CommandRowIcon.svelte            the icon of a row: the entity icon, or a glyph in its color
command-row.attachments.ts       the fade of a row that a new search shows
command-row.ts                   the types of a row and of the inputs of the presenters
command-sources.state.svelte.ts  the lists. Each list reads only with its permission, while the bar is open
command-search.state.svelte.ts   the server search: jobs, triggers, secrets of each project, users, packages
command-rows.presenter.ts        builds a CommandRow from each page, command and entity
command-search-rows.presenter.ts the rows of the server search, their actions, the recent snapshots
command-results.presenter.ts     prefixes, chips, groups, order, limits
command-recent.ts                the recent rows of a workspace, in localStorage
CommandSearchStatus.svelte       the small "Searching…" line of a section
CommandConfirm.svelte            the confirmation in the bar
RunPipelineConfirm.svelte        the same for a run
```

Rules:

- A feature adds a command in its `presentation/<feature>.commands.ts`, and declares it in `commands`
  of its `*.module.ts`. A new page needs no command: the bar reads the sidebar links with `navLinks()`.
  Add `keywords` to a link when a user can use another word for the page.
- A command has a kind, and the kind sets the verb: `go` Go to, `create` Create..., `choice` Use, `toggle`
  Turn on or Turn off, `confirm` the verb of the command. Three dots mean that a step follows. No real
  command uses `toggle` now. The first one is the on/off of a trigger.
- A command must make a change that the user can see. `SidebarProvider.open` is not such a change: on a
  desktop, `DoubleSidebar` does not read it. Do a browser check for a new command: a test of a value does
  not show this error.
- A command has a `permission`. `apps/web/src/__test__/module-permissions.test.ts` fails if it has none.
  A command with no permission goes in `UNGATED_COMMANDS`, with the reason.
- **The bar has one height as a person types**: the list has a fixed `h-*`, "Nothing matches" is in its
  center, and the row of the sentence has the room of two lines on a phone and of one line above.
- **The bar never deletes.** Add a delete command only with a new decision.
- A row must not read the same as another row. `ui/CommandBar/command-bar-labels.test.ts` checks this,
  and checks the typing errors on the real labels in the two languages. Run it when you add a label.
- A list of the bar uses `notifyOnChangeProps: 'all'`. TanStack tells only the changes of the fields that
  were read, and the bar reads the state of a list at the first key.
- **The bar reads the cached lists of the features, never a list of its own.** The lists: the pages
  (`navLinks()`), the commands, the projects (`projectQueries.lookup`), the project groups
  (`projectGroupQueries.list`), the pipelines, the fragments of the library (`fragmentQueries.list`),
  the dashboards (`dashboardQueries.list`), the apps and runners, the members, the roles, the secrets
  of the open project (names only, never a value) and the workspaces. No list reads at each key: a
  list that can be too big for the browser needs a server search, with a pause after the typing.
- **Opening the bar never writes data.** A list of the bar only reads: with no dashboard on the
  server, the bar creates none. The chip of the dashboards then shows the page of the dashboard
  (`chipOnly`: the row shows under its chip only, with the id of the page), and the page creates
  the first one.
- **A row shows the visual of its entity**: the icon of a project (`look`), the folder color of a
  group (`iconColor`), and a glyph before the place (`placeGlyph`): the folder of the group of a
  project, the lock of a personal dashboard, the people of a shared one. `facts` comes after the place
  and is not searched (the number of projects of a group, the creator of a shared dashboard).
- A group goes to `projects?group=<id>`: the projects page opens the group, scrolls to it and flashes
  its header (`features/project`). The section of the groups comes before the projects: the text of
  a group also finds its projects (by their place), and the group must stay in the first rows. The
  fragments show with the chip of the pipelines.
- A form stays open after the bar closes, so `GlobalSearch` keeps it, not the bar.
- A row of a person, a runner, an app or a project shows its `look`, as everywhere else: the photo or
  the initials color (`IdentityAvatar`, solid for the reader), or the icon (`EntityIcon`), at 20 px.
- « New project in <group> » is a row of each group of the projects, for a person with
  `CREATE_PROJECT`: it opens `projects/new?group=<id>`. The groups read only for this person.
- A workspace row shows the icon of the workspace (`look`, from `workspaceIconProps`), and the owner
  (avatar and name) as its place, then the role of the user and the counts (`facts`). It never shows
  a part of the id: two "Personal" differ by their owner. The footer says "Switch to Personal of
  <owner>". `workspaceQueries.mine()` holds only the own workspaces. For a user with
  `LIST_ALL_WORKSPACES`, `command-sources` asks the server for a few workspaces of other users with
  the text of the bar, after a pause (`workspaceQueries.all`). `workspaceDrafts` puts them after the
  own ones (`rank`), with the role "Instance admin", then the row "All workspaces…".
- A `pinned` row shows with the results of its group, also when the text does not match it. It does
  not show alone.
- In a group, the rows that match as well keep the `order` of their commands (the versions of the
  release notes, the newest first). Before it come the open project, the recent picks and the
  row whose name holds the most words of the text as they are, one after the other (`0.7.0` finds
  0.7.0 first, though the newer versions also hold `0` and `7`). The shorter name comes after it.
- **The server search** (`command-search.state.svelte.ts`) finds the jobs (by the number `#<short id>`,
  the branch, the pipeline or the project), the triggers, the secrets of each project (names only),
  the users of the instance and the packages of the marketplace. It uses the list RPCs of the
  features (`jobQueries.search`, `triggerQueries.search`, `secretQueries.search`, `userQueries.search`,
  `marketplaceQueries.list`). It sends after a pause of 200 ms, with 2 characters or more (one is
  enough for a job number in the tab of the jobs or after `#`). A new text stops the old call: the
  queries pass their `signal` to the client. The old rows stay until the new ones come
  (`placeholderData`), and the section shows `CommandSearchStatus` while it waits.
- Each kind reads with the permission of its pages, and its tab shows only then (`available`): the
  jobs with `LIST_JOBS_BY_WORKSPACE` and `LIST_PIPELINES_BY_WORKSPACE`, the triggers with
  `MANAGE_TRIGGERS`, the secrets with `LIST_SECRETS` (the server gives only the projects that the
  reader can read), the users with `canListUsers()`, the packages with `LIST_PIPELINES_BY_WORKSPACE`.
  A tab with no text lists the newest rows of its kind. The server matched these rows: they show
  also when the fuzzy match of the bar fails (`found`).
- An action of a row comes just after its row (`follows`), and uses the confirmation of the bar:
  "Rerun…" on a failed job (`CREATE_JOB`), "Disable…" on an enabled trigger (destructive), "Enable"
  on a disabled one (not for a trigger of a pipeline file), "Copy" the name of a secret (never the
  value).
- The recent list keeps a snapshot of a job, a trigger, a secret, a user or a package
  (`toRecentRow`): the bar has no list of these kinds with no text.

## The wrappers

- The wrappers own the **URL → store** direction of context sync. The URL is the source of
  truth. Do not add a store → URL sync.
- **A wrapper reads its parameters once, when it mounts.** The router mounts the wrappers again
  for each new pathname; during the exit animation the old wrappers stay on screen, so they must
  not react to the new URL.
- The effects read the context store with `untrack`, else the old and the new wrapper could set
  the store one after the other.
- `syncWorkspace` keeps the store equal to the list of workspaces, also when the list changes after
  the mount. A new name goes to the store with no navigation. A new slug of the active workspace
  opens the same page under the new slug. This starts from the list of the server, so it is not a
  store → URL sync.
- The list holds only the workspaces of the person. `syncWorkspace` asks the server for a slug that
  is not in it (`workspaceQueries.bySlug`) before it redirects: an instance admin opens the workspace
  of another user with its URL. A URL with no workspace, like `/marketplace`, keeps its page with no
  call.
- **`WorkspaceSyncWrapper` renders its page only after the slug names a workspace of the person**
  (`matched` of `syncWorkspace`). A URL with no workspace, like `/marketplace`, reads its page as
  the slug. No page and no redirect of the mount runs for it, so `syncWorkspace` reads the URL that
  the person opened and opens the same page in the active workspace (`/<slug>/marketplace`). If
  the redirect of the root of the workspace ran first, it would add `/dashboard`, and
  `/<slug>/marketplace/dashboard` is the page of a package. A URL with no workspace that no route
  matches (`/marketplace/helm`) gets the not-found page. `matched` stays `true` after a new slug,
  so the old page stays on screen during its exit animation.
- `ContextCleanerWrapper` also handles a project id that no longer exists: it redirects out, and it
  does not render the page of a project that `cleanContext` knows is gone.
- `cleanContext` reads the project of the URL with `projectQueries.byId`, and keeps the project of
  the store equal to the answer, also when the answer changes after the mount. So a project on any
  page of the list, a direct link, a search result and a rename in another tab give the correct
  name. It writes only while the URL still points at its project, because a read can end during the
  exit animation.
- **The answer `null` proves "gone" only with `canListProjects`.** The server gives the same code
  for an unknown project and for a refusal. `project.view` permits the read of one project and the
  list, so a person who can list the workspace is never refused for a project that exists. A custom
  role with `pipelines.view` only can be on a project page and be refused: this person stays on the
  page. A project of another workspace also counts as gone.
- **`cleanContext` compares only after `syncWorkspace` wrote the workspace of the URL.** It is the
  child effect, so it runs first. Without this wait, a browser back after a change of workspace
  counts the project as gone.
- **`projectQueries.byId` has no `can()` gate here.** The permissions of a project load only for the
  project of the store, and `cleanContext` writes this project. A gate never opens.
- `cleanContext` also gives the icon of the project to the trail of the top bar
  (`setProjectCrumbIcon`, with the id of the project). `projectCrumbIcon` gives it only while the
  URL is on this project: the entity crumb holds a skeleton before the answer, never the icon of
  the project before. A gone project clears it, and a wrapper that leaves clears it once the URL
  left its project.
- `namePipeline` gives the store the name of the pipeline of the URL (`pipelineQueries.byId`, with
  `READ_PIPELINE` in `enabled`). A link, a reload or a search result opens a pipeline page with no
  name in the store, and the crumbs then show the id. It reads only when the store does not name
  this pipeline, because the editor page reads the same key, and a refetch replaces its draft. It
  follows the answer in the cache, thus a saved rename goes to the crumbs. Like `cleanContext`, it
  writes only while the URL still points at its pipeline.
- A full load of a deleted or unknown URL shows one error toast: the page mounts and its own list
  fails before the read of the project answers. The wrapper does not hold the page until this
  answer, because each first entry in a project would then wait for one more call.

## The shell parts

- `linkParams` gives the sidebar links the slug of the **active workspace** (context store).
  The top bar shows the workspace in its switcher, so no crumb names it.
  `breadcrumbParams` gives the crumbs `projectName`, and `pipelineName` —
  the name of the active pipeline only when it is the one in the URL, else its id, so the crumb
  identifies its pipeline before `namePipeline` has the name, and for a person without
  `READ_PIPELINE`. On a wide screen the crumbs "Projects" and the project name are not shown:
  the title of the second sidebar does this work.
- `ShellBrand` is a plain link: the router follows it, and a Ctrl click opens a new tab. It reads
  the slug from `linkParams`, so it follows a change of workspace. With no active workspace it
  opens `/`, and `/` picks the workspace of the user. It gets no prop. The mark (18 px) is always
  the same node and never moves. The wordmark is a layer of the lockup of 36 px that fades and
  slides with the row labels of the rail (`SIDEBAR_FADE`) and is cut on its left, so it does not
  draw the mark twice. The layer is in a wrapper (`data-slot="brand-wordmark"`) that does not move
  and has the box of the lockup image that shows: the arrival reads the box of this wrapper, thus
  the slide of the layer does not move the place where the mark lands. The layer uses opacity,
  never `hidden`.
- `WorkspaceSelector` shows `WorkspaceList` from `features/workspace` and opens
  `AddWorkspaceDialog` and `WorkspaceRowDialogs` (edit, delete), all through the **loaders** of its
  barrel. An action of a row closes the menu first: the dialogs are beside the menu, not in it. Its menu is wider (`w-72`) for a
  user with `LIST_ALL_WORKSPACES`: the rows of the workspaces of other users show their owner. The
  icon of the trigger comes from `createWorkspaceOf`: the workspace of another user that an admin
  opens is not in `mine`.
- `createShell()` is created once, in `WorkspaceGate`. It loads the workspaces of
  the user (`failure` when they do not load: the gate says so, and never shows the welcome screen), and an effect calls `syncMyPermissions` (`features/roles`) when the active
  workspace, the project or the page changes. It is the only writer of the permissions store.
- `reportQueryError` is the app's single error report. **A query or a mutation must not add its
  own `onError` toast.** A failure on the network never ends the session: only the server ends
  it, with `UNAUTHENTICATED`. A *query* that fails on the network waits for the probe of
  `checkService`: in an outage the banner is the message, and when the API answers, the reads that
  fail together share one toast. The user stays on the page; a *mutation* only toasts. A read with
  `toastsLoadError` gets no toast when a list of the page shows the same failure at the same time. A failure with `repeated` shows no new toast:
  the user was told at the first failure, and a focus or a poll fails again at each turn. It still
  goes to the console, and `UNAUTHENTICATED` still ends the session.
- A *mutation* that the server refused because the item changed since it was read (`ABORTED`,
  `isConflict()`) is shown as a conflict, with a warning toast in the words of the app, and
  `reportQueryError` invalidates every query (`getQueryClient().invalidateQueries()`), so that
  the screen shows what the server has. An open form or an unsaved draft keeps the input of the
  user. The client does not know which item the server refused, and a conflict is rare: one full
  invalidation is cheap. A page adds nothing of its own for it.
- On `UNAUTHENTICATED`, `reportQueryError` signs out and loads `loginPathBackTo(window.location)`
  (`features/login`): after the sign-in, the user comes back to the page, with its query and its
  fragment. The return path is in the fragment of `/login`, thus a token of the page (the
  `/invite#token=...` page of an extension) never goes into a query. On `/login` itself, and for
  a path that `safeReturnPath` refuses, it loads the plain `/login`.
- When the server gives no answer about the session, `hasSession` rejects. On a first load, the
  auth guard shows a retry view and tries again every 5 seconds. With a loaded page, the page
  stays.

## `__test__/feature-permissions.test.ts`

It reads source, enumerated from `modules`:

1. **A feature that mutates gates something in its UI.**
2. **A query another feature imports checks for itself.** Crossing a barrel means running
   outside the owner's route guard.

Both are **completeness, never correctness**. `UNGATED_FEATURES` and `UNCHECKED_SHARED_HOOKS`
are ratchets. Entries marked `SEEDED DEBT` or `TRIAGE` are open questions, not decisions. The
page-level rule (every page in the shell declares a `permission`) is in
`apps/web/src/__test__/module-permissions.test.ts`, because it enumerates every extension.

## Rules that bite here

- `localStorage.token` is a three-way contract: `features/login` writes it, `platform/grpc`
  reads it for the auth header, `AuthGuard` reads it to redirect. Change all three at once.
  The shell never writes the session: the menu calls `signOut` and the error report calls
  `closeSession`, both from `features/login`.
- `NavUser` shows the person with `IdentityAvatar`, imported **by path**
  (`@shared/presentation/ui/data-display/IdentityAvatar/IdentityAvatar.svelte`): the barrel of
  `@shared/presentation/ui` re-exports the other shared components, and this file is in the entry
  chunk. "Who am I" is `userQueries.me`, never `localStorage.userId`.
- After the first workspace, the shell opens its dashboard (`workspaceUrl(name)`).
- **A user with no workspace is not stuck.** Under its card, the first-workspace screen
  shows `SessionLine` ("Signed in as <name>", "Account" to `/account`, "Sign out"). It shows the
  create form only with `CREATE_WORKSPACE`; without it, it asks the user to wait for an
  administrator. The `personal` mount (`PersonalLayout`: `AuthGuard`, the logo and a centered
  column like the sign-in pages, a "Back" link to `/` above the page; no `WorkspaceGate`, no
  sidebar) holds the pages that need no workspace: `/account`. The page itself puts the
  sign-out after its last section: the router places a page out of the flow of its layout
  (`PageTransition`), so nothing can follow `children` in a layout.
- **The pages of the server are a space apart, at `/admin`**, outside any workspace (the slug
  `admin` is reserved on the server). The feature modules put them on the `admin` mount, and
  their links in the section `instance`, under the headings of `ADMIN_NAV_HEADINGS`
  (`shared/presentation/admin-nav.ts`). The core draws the frame of the space: no rail, no
  brand, no search, no bell and no switcher. Its trail has no root and starts with the page
  (`Users`, `Roles › <role name>`), and `AdminBar` puts the host after the trail, before "Back to
  <workspace>", from 1024 px (`lg:flex`, 240 px at most). `AdminColumnWrapper` gives the pages a
  column as wide as the frame, so a page of the administration sets no width of its own.
- **The administration has two ways in and one way out.** The rail item and "Instance
  administration" in the user menu (only with one of its pages) open `/admin`, which goes to its
  first page that the person may open. "Back to <workspace>", in the bar and in the same place
  of the user menu, opens the last page of the workspace that this tab showed
  (`rememberWorkspacePage`), else the dashboard of the active or the last workspace, else `/`.
  The `instance` mount has no wrapper: a redirect of an old link is not a page to come back to.
- `LaunchOverlays` shows one window at a time: the release announcement while it is unseen,
  then the onboarding tour (`loadOnboardingTour`). Do not mount a first-launch window beside it.
  A new account knows no other version: it starts with the welcome, and the announcement of the
  present release is dismissed for it (`skipReleaseOfNewAccount`).
  It waits for `userState.whenLoaded()`, so a new device does not show a window that the person
  already closed.
- `/` opens the workspace of the key `last-workspace` when it is on the list of the person, else the
  local context, else the first workspace. A new device thus opens the last workspace of the person.
- **The dashboard is the default page of a workspace.** `workspaceUrl(slug)` with no path gives it:
  `/`, a change of workspace, a project that is gone and the link of the not-found page all land
  there. Give a path only for another page.
- `locale` and `last-workspace` have `upload: false`: the load of a page writes these local values,
  so a local value does not prove a choice of the person. Only `chooseLocale` and
  `rememberWorkspace` send them.
- **Announcing a new feature is editing `RELEASE_NOTES` of `features/onboarding`, nothing else**
  (see its `AGENTS.md`, "Release notes"). The release notes page, the dialog, the hint of the
  user menu, the command bar and the sidebar badges follow. A highlight keeps its `id` and its
  `since`: they key its flag. `ANNOUNCED_VERSION` keys the flag of the dialog: bump it to show the
  dialog again at launch.
- The shell may read a feature's queries, but must not own business logic.
- After moving a component in or out of `shell/`, run `node scripts/restore-translations.mjs`.

## Before done

`pnpm typecheck && pnpm test && pnpm lint && pnpm depcruise && pnpm depcruise:cycles && pnpm i18n:collisions`
— all clean. New strings: `pnpm extract && pnpm compile`.
