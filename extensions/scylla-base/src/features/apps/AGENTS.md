# `features/apps` — agent guide

The apps of a workspace (`scylla.apps.v1.AppService`). A runner is an app that runs jobs
(`runner`); a CI or a script is an app that does not. Two pages list them: `runners` and `apps`,
under the folding item "Machines" of the sidebar (a `NavGroup`).

**Layer** `features/` · **id** `apps` · **DI keys** `appsRepository`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts`.
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## What it does

- `presentation/apps.commands.ts`: "Create runner..." and "Create app...", for the search bar.
- An app has no shared secret. `CreateApp` and `CreateJoinCode` give a join code; the machine
  runs `scylla-runner join <server> <code>`, makes a key pair and sends the public key. The keys
  card lists the keys and revokes one.
- The roles of an app are workspace roles, given with `AccessService.Grant` (see
  `features/access`): a runner needs `runner`.
- The recent jobs of a runner come from `JobService.ListWorkspaceJobs` with its id. Its stats come
  from the server (`runner-stats.struct.ts`), for days in UTC: by default the last 30 days, or a
  period (`stats-period.struct.ts`). The server starts a period at the creation of the runner and
  keeps at most 366 days. The web uses the same limits (`periodBounds`).
- "Add a runner" is a page (`ui/NewRunner/`, route `/runners/new`, `CREATE_APP`) in three steps on
  a rail (`RunnerStep`): name and access, install, connected. Every entry opens it: the header and
  the empty state of the list, `NoRunnersNotice`, the command bar, the tour. Step 1 chooses the
  projects in one step (`ProjectChooser`: two radio cards, the list shows at once; "Some
  projects" is disabled in a workspace with no project). After "Add runner", the page replaces
  its URL with `/runners/<id>/connect` (`READ_APP`): the same page, at step 2. The route changes,
  so the page mounts again: `new-runner.state.svelte.ts` hands the code of the creation to it (one
  slot), and a new code would stop it. With no hand-over (a reload, "Finish setup", a new join
  code), the page reads the runner, keeps its count of keys, and makes a new code. A user who is
  not the creator and has no `create_join_code` goes back to the runner page.
- The install step (`NewRunner/InstallStep/`) has four tiles (Linux, the default, macOS, Windows,
  Docker) and one command in a `CopyBox` with a footer: the short line of the system and an "i"
  `HoverCard` (`InstallInfo`), the countdown and "New code". The short lines are true for the
  scripts of the server (`install.sh` asks for sudo on Linux only, `install.ps1` needs no admin
  rights). The Windows card shows the two ways to open PowerShell apart. An expired code is faded,
  with "New code" over it. The options row has the jobs at once, the runtime (or, for Docker, the
  socket of the machine) and "Install by hand". Linux and macOS have the same command.
  Under the Linux command, a line tells that `install.sh` adds the user `scylla-runner` to the group
  `docker` (root rights), and that the runtime None (`--container-runtime none`) skips it. With
  None, the line tells that the script does not add it. The line has the size of its longer text
  (`StableLabel`), thus the options row does not move when the runtime changes. The scripts of
  macOS and Windows change no group, and the Docker tile runs no script: they show no line.
  The commands name the server with `--url` or `-Url`, so the address in the command wins over the
  address in the script. The Docker tile uses the image of the server (`appQueries.server`, from
  `GetCapabilities`), replaces a loopback host with `host.docker.internal`, and has no runtime
  choice. Its choice "Run container steps" gives the socket of the machine and a warning. After one
  minute, step 3 shows the command of the logs of the tile. The Windows command reads the log of
  the runner of the user (the install with no admin rights), or else the logs of the service.
  `appQueries.waiting` asks for the app each 2 s until a machine joined with a new key and the
  runner is connected (`hasJoined`). Between these two events, `isJoining` shows "The machine
  joined". A `Button` in a form must have `type="button"`, because the primitive has no default
  type.
- The leave prompt (`leave-prompt.state.svelte.ts`, `LeaveRunnerDialog`): at step 2 of a runner
  that never had a machine, while no machine joined (waiting or expired code), a navigation in the
  app (`guardLeave` of `@scylla/core-sdk`: the router, a "Cancel", back and
  forward) opens a dialog: Stay, Keep runner (the navigation goes on, and a toast offers "Finish
  setup"), Delete runner (`appMutations.remove`, then the navigation goes on). A reload or a closed
  tab shows only the prompt of the browser: nothing is deleted in the background. No prompt at
  step 1, after a machine joined, or for a runner that had a machine.
- The runners page (`components/RunnersList/`) shows four stat cards, filters by state
  (`runner-list.struct.ts`: a running runner is also online), a search on the name and the host name,
  and a table. The access column needs `list_workspace_members`: `appQueries.runnerAccess` reads
  the roles of the workspace and of each project (`runner-access.struct.ts`). The sparkline comes
  from `appQueries.runnerStats` (one call for the workspace). When the list does not load, its "Try
  again" reads the stats that failed too; stats that fail alone never hide the list. The stats need
  `READ_APP_STATS` (`list_agent_stats`), not only `list_apps`: without it, the list and the runner
  page show no stats and ask for none. Disable and delete need `delete_app`. A runner that never
  connected shows "Finish setup" in its status and in its menu; the others show "New join code".
  Both open `/runners/<id>/connect`. A new join code needs `create_join_code`, and the rename and the revoke of a key need `rename_app_key` and
  `revoke_app_key`, as the routes of the server. The server also gives these three to the creator
  of the runner: the page gives them when `createdBy` is the user of the session. The other apps
  have their own page (`AppsList`).
- **The actions of a row are a menu only, on `RowActions`**: `AppRowMenu` in the rows and
  the phone cards of the runners and the apps, and the menus of the keys (`RunnerKeysCard`) and of
  the credentials (`AppCredentialsCard`; `canEnd` tells for each one if the person may end it: `revoke_app_key`, or
  the creator of the app for a key and a CI identity). A key or a credential with no action, for example a revoked one, has
  `menu={false}`: an empty box keeps the place of the button, thus the row keeps its height.
  The top line of `RunnerCard` holds the name and the menu only: the status and the compatibility
  mark are under it, thus a usual name shows whole at 375 px.
- The "+" of the two sidebar links needs `CREATE_APP`: `runners/new`, and `apps?add`, which opens
  `AddAppDialog` (`onOpenRequest` in `AppsList`).
- The apps page (`components/AppsList/`) is a table of the other apps. Each line reads its own
  credentials (`credentialQueries.allOf`, one query for each line) and shows the one that needs
  attention first (`mainCredential` in `app-list.struct.ts`). A user may list the apps and not
  read one of them: that query gives `null`, with no error, and the line shows a dash. The access
  column needs `list_workspace_members` (`appQueries.appRoles`). Each line starts with the icon of
  the app (`IdentityAvatar`, kind `app`).
- With no item, both pages show `EmptyState` of `@scylla/ui`, with the add action for a person
  who can create an app. The icon and the title have their own grid row, between two rows of 2fr
  and 3fr. The text and the button are in the 3fr row. Thus a longer text does not move the icon
  or the title, unless the text and the button are taller than this row. Do not center the full
  group: its height changes with the text.
- **A list in a card that does not load shows a compact `ErrorState` with a retry** (`AppRolesCard`,
  `RunnerJobs`, `RunnerRecentJobsCard`, `RunnerAccessCard`, `RunnerAccessSummary`), never the empty
  text or a skeleton with no end. A refresh that fails keeps the list. `loadFailureOf`
  (`@shared/presentation/presenters/load-failure.presenter.ts`) gives the props of the `ErrorState`
  from the query. `RunnerJobs` has its own rule, because its list keeps the last one as a
  placeholder: "Show 10 more" that fails keeps the jobs, with the error in the place of the button.
  The jobs that it adds unfold (`unfolds` of `RunnerJobRow`); a job that a refresh brings fades in.
  The error that goes closes with `unfold` too, not `fold`: with one curve, the card moves one time.
  `AppCredentialsCard` has several sources: it keeps the credentials that loaded, and its error names
  the missing ones (the API tokens, the CI identities or the two). The error, the bar, the cards and
  the table are the parts of one `morphHeight` box, so the height moves one time; while "Try again"
  runs, the rows that come wait for its end.
- **A card says nothing about a list that it does not have**, while it loads and after a failure:
  `RunnerNowCard` then gives the number of jobs that the runner runs, `RunnerStatsRow` a dash in the
  place of the last run, and `AppActivityCard` "The last use is not known."
- **The figures of a runner keep to the same rule** (`runner-stats.state.svelte.ts`): `level` is `none`
  only when the server says that no job ended, and `timelineFailure` and `periodFailure` give the two
  errors. The first takes the place of the Activity card, the second the place of the stats row (and
  of `JobsPerDay/`), under the timeline. While a new try runs, `runnerStatsOf` gives the last period as
  a placeholder: it is not the answer, and the error stays. In the list, the dash of a runner has a
  tooltip only when the page knows its reason.
- **`runnerAccess` and `appRoles` have `retry: false`**: each read inside them has its own new
  tries. With new tries on the two levels, the error came after 35 s.
- The runner page (`ui/RunnerDetails/`, route `/runners/:appId`) has one ViewModel
  (`runner-page.state.svelte.ts`: the permissions, the queries, the tabs and the dialogs). Under the
  header and a banner when it is disabled, it has five tabs (`Tabs` of `@scylla/ui/primitives`):
  Overview, Jobs, Activity, Settings and Machine. The URL keeps the open tab (`?tab=jobs`,
  `runner-tab.state.svelte.ts`); the default tab writes nothing, and a tab that the user may not see
  (Jobs without `list_jobs_by_workspace`, Activity without `READ_APP_STATS`) opens the overview.
  Only the open tab mounts, and it fades in. The header and the tab bar do not move when the tab
  changes. The header has the status pill on the line of the name, and a "…" menu
  (`components/AppHeaderMenu.svelte`): Change the icon…, Finish setup or New join code, Copy the
  ID, Enable, then the destructive items after a separator (Disable…, Delete the runner…). The
  page opens the dialogs of the menu (`AppIconDialog`, `DeleteAppDialog`, the confirmation of
  Disable), so that each tab can open them too. The page of another app has the same header and
  menu. Overview (`RunnerOverview/`): what the runner does now (its slots, its running jobs, its last
  contact), the stats row, the 5 recent jobs with "All jobs", and an aside with the machine (one
  line on a phone), the access and the labels, and the jobs of the last 14 days. Jobs
  (`RunnerJobs/`): a filter of the states with their counts since the runner joined, a search on the
  server (`AppJobsQuery.text`), and "Show 10 more" (`runner-jobs.state.svelte.ts`,
  `appQueries.jobPage`, which keeps the last list on the screen while the next one loads).
  Activity (`RunnerActivity/`): one card with the presets, the timeline, the stats row and the jobs
  per day. Settings (`RunnerSettings/`): the access (Change: `runnerChanges` in
  `runner-access.struct.ts` gives the grants before the revokes; `appMutations.changeAccess` sends
  them one by one), the labels, the icon, the jobs at once (`RunnerCapacityCard`), Disable or
  Enable, and the delete zone (type the name). Machine
  (`RunnerMachine/`): the machine card, the keys (rename, revoke, new join code) and the uninstall
  commands. An empty state gives the next step: Finish setup, Give access, or Open the projects.
  A runner that never said hello shows a connect card with "Finish setup", which opens
  `/runners/<id>/connect`; "New join code" of the menu and of the keys card opens it too. Do not make the code on
  the open of the runner page: a new code stops the code of a machine that installs now. The machine card
  (`RunnerMachineCard/`) shows the versions of the runner and of the server as text. When the runner
  is `outdated` or `unsupported` (`needsUpdate`: the server compares the protocols), they are
  badges: warning, or destructive when the server refuses the runner, with the hint in a tooltip.
  Each feature is a badge (`FeatureBadges`): a check for a feature of the runner, a warning with
  the fix in a tooltip for a missing feature (`featureFixOf`: `checkout` on a runner with the
  protocol 2 needs Git, else a new runner). It shows the update commands (`UpdateCommands`) when the
  runner needs an update, or when the releases of the two versions differ (`releaseOf`: a build
  that is not a release adds its commit as build metadata, `0.7.0-rc.1+240da00` or
  `0.7.0-rc.1+dev`, and downloads the same release). The card and the overview summary show the
  program of the runner and its version (`programText` in `presenters/runner-host.presenter.ts`):
  `scylla-runner` (`OFFICIAL_RUNNER_PROGRAM`) with the runner version when the hello gives no
  program. The official update commands show only for `scylla-runner` (`isOfficialRunner`).
  Another program gets a text that tells to update that program.
  The labels card (`RunnerLabelsCard`, under the access card) shows the labels of an admin
  (`labels`) apart from the labels of the machine (`automaticLabels`: the system, the
  architecture and `container`, from the last hello). Only `SET_APP_LABELS` (`set_app_labels`,
  the admins of the workspace, not the creator of the runner) changes the labels of an admin, in
  a dialog (`RunnerLabelsField` of `@shared/presentation/ui`). The runner never chooses its labels:
  it only suggests some (`host.suggestedLabels`). The card shows the suggestions apart, without a
  label that the runner already has (`suggestedLabelsOf`). With `SET_APP_LABELS`, one button adds a
  suggestion through `setLabels` (the current labels plus the new one). A suggestion places no job.
  The list shows both kinds in a Labels column, the labels of an admin first.
  The jobs at once: `capacity` of the app is the number in use, the one that each screen shows.
  `host.capacity` is the number that the machine gave in its last hello: only the capacity card and
  its dialog show it. The two are different only when an admin set a number here, thus there is no
  flag. "Go back to N" sends the number of the machine with the same mutation (`setCapacity`). Only
  `SET_APP_CAPACITY` (`set_app_capacity`, the admins of the workspace, not the creator of the runner)
  gives the buttons. `runnerCapacityOf` reads the typed number (1 to `MAX_RUNNER_CAPACITY`). A lower
  number stops no job: the card "Now" (`RunnerNowCard`) then shows more jobs than slots. An older
  server gives no `capacity`: the mapper takes `host.capacity`. `setCapacity` also invalidates the
  slot usage of the dashboard, which holds the total of the slots.
  The icon card (`components/AppIconCard/`, under the labels card) shows only with
  `SET_APP_ICON` (`set_app_icon`, the admins of the workspace). It opens the `IconPicker` of the
  projects, with the default icon of a runner (`bot` on `info`) and the recent colors of
  `features/project`. The page of another app shows the same card, with the default icon of an
  app (`blocks` in grey, `defaultAppIcon`). On the runner page and on the app page, with the same
  permission, the icon of the header is a button that opens the dialog of this card too
  (`AppIconDialog`, which the page owns; `onChange` of `AppIconCard` asks the page to open it). The picker of an app has the Avatar tab (`avatar` of `IconPicker` and
  `IconField`): a glyph avatar that the server draws as an SVG image. "Make an avatar" of the
  card opens the dialog on this tab with a random avatar. `runnerIconChoice` opens an image with
  `glyph` on its options, and `runnerIconChange` sends nothing for the same avatar.
  `runnerProfile` (`presenters/runner-icon.presenter.ts`) gives the icon to `IdentityAvatar`: the
  header, the rows of the list and the cards of a phone. The barrel exports it for the job page
  (`features/jobs`), which shows the icon of the runner of the job.
  `RunnerCompatibilityBadge` shows "Update needed" or "Incompatible" in the list and in the header.
  The Machine tab shows the uninstall command for the system of the runner
  (`RunnerMachine/RunnerUninstallCard.svelte`). A Docker runner reports `linux`, so Linux also shows
  the Docker command. The success rate and the memory follow the
  language of the UI ("95 %", "24 Go" in French): `presenters/runner-figures.presenter.ts`.
- The timeline and the period: `runner-stats.state.svelte.ts` asks for two periods with
  `appQueries.runnerStatsOf`: the days since the creation of the runner (the strip of
  `RunnerTimeline/`), and the chosen period (the stats row and `JobsPerDay/`). The URL keeps the
  period: `?period=7d|90d|all`, or `?from=YYYY-MM-DD&to=YYYY-MM-DD` after a drag
  (`mappers/period-search.mapper.ts`). The default, 30 days, writes nothing. A drag changes the URL
  only at its end (`timeline-window.state.svelte.ts`). The edges of the window are sliders: an
  arrow moves one day, Shift and an arrow move 7 days. The timeline shows from the day that the
  runner joined. A runner with no ended job shows no timeline: the card shows the last 30 days and
  hatches the days before the creation of the runner. How much the Activity tab shows comes from
  `activityLevel` (`presenters/runner-activity.presenter.ts`): no ended job gives a short block
  with the next step; a runner that joined today gives one line and "See the N jobs"; a runner
  that joined fewer than 14 days ago gives the stats and the chart of each day since, with no
  timeline and no presets. When two presets give the same period, the selected preset stays the
  one that the user chose. The days of the strip fill its width (`timelineStrip` in
  `presenters/runner-timeline.presenter.ts`). The first day and "Today" are in one row that grows
  to the left, so they do not overlap. The window
  is at least 28 px wide (`windowBox`), so its two handles do not cover each other. A disabled
  runner gets a hatched zone after the day that it was disabled. More than 90 days show one bar for
  each week, aligned on the last day (`presenters/jobs-chart.presenter.ts`).
  A day with 3 failed or orphaned jobs or more is an incident: a red dot on the strip.
- The page of another app (`ui/AppDetails/`, route `/apps/:appId`) shows the header (with the
  "…" menu of the runner page), the workspace roles, the activity (the latest sign-in of a credential), the credentials
  (`credentialRows` in `app-credentials.struct.ts`: the tokens, the CI identities and the keys,
  with the expiry states of `@shared/domain/structs/api-token.struct.ts`), the icon card
  (`SET_APP_ICON`), "Add a credential" (`AddCredentialDialog/`: the dialog and its private form,
  made again at each opening) and the delete zone. The header shows the icon of the
  app. The labels of a credential come from `presenters/credential-labels.presenter.ts`.
- Both detail pages end with 80 px, from `PageFrame`. The `main` of `PageTransition` is `absolute`, thus
  the shell adds no space under a page that is taller than the view. A shell overlay can float in
  the last 56 px of the view, at the right. With less space, it covers the last card.
- "Add an app" (`components/AddAppDialog/`) has three steps: icon, name and roles (`grantsOf`),
  the connection (API token, CI identity or key pair), and the credential.
  `credentialMutations.createApp` makes the app, sets its icon, gives its roles, then makes the
  credential; a key pair gets the join code of the new app at the end of step 2. The token form
  is shared (`@shared/presentation/ui` `TokenForm`, `@shared/domain/structs/token-actions.struct.ts`:
  the boxes of the advanced limits and the presets). A CI identity gets the preset `full`: its roles
  bound it. `ci-ref.struct.ts` writes a GitHub branch as `refs/heads/<name>`, because the server
  compares the `ref` claim as it is. The code samples (`app-snippets.struct.ts`) call the JSON
  gateway `POST /api/<package>.<Service>/<Method>`.
- **Each form that creates an app has the icon** (`IconField` of `@scylla/ui`), for a user with
  `SET_APP_ICON` only: step 1 of "Add a runner" (`NameStep`) and step 1 of "Add an app"
  (`RolesStep`). The editor of the icon is a second screen: `AddAppDialog` is a `ScyllaDialog`
  with `screens` and `stable`, thus the dialog keeps its size, and Escape goes back first. `CreateApp` has no icon: `withIcon` (`apps.queries.ts`) sends it in a
  `SetAppIcon` just after, in the same action. When only the icon fails, the app stays and one
  error toast says that its icon is not saved. An app has no edit form (no `UpdateApp`): the icon
  card of its page edits the icon. An image goes as bytes at the submit only.
- **A list of projects to choose shows its load in its box** (`ProjectChooser`, `RolesStep`, and
  `TokenForm` with `projects` and `projectsFailure`): a skeleton, or a compact error with a retry.
  With `projects` `undefined`, `TokenForm` waits: a dialog that reads no project gives an empty list.
- **The lists of the apps, the runners and the keys are cards in a box under 640 px**
  (`createCompactContainer(CARD_LAYOUT_WIDTH_PX)`): the width of the box counts, not of the window.
- **The skeleton of a list of cards has the height of its card**: `APP_SKELETON_CARD`
  (`AppsList/app-card.ts`, 114 px) and `RUNNER_SKELETON_CARD` (`RunnersList/runner-card.ts`,
  146 px, a runner with no label). Measure the card again when you change it.
- **The phone card of an app does not grow when its calls end.** The credentials and the roles come
  after the list: `AppRow` keeps one line of 16 px for each (`min-h-4`), with bars while the
  credentials wait. A call that fails keeps the two lines, with a dash. Without `READ_APP` there is
  no call for the credentials, so the card has no line for them. A text that wraps on two lines
  makes the card higher: the card cannot know it before the call ends.
- `NoRunnersNotice` is in the text line of the header of the jobs, never above it: the table does
  not move. It takes the id of the pipeline as `children`: the two share one cell of a grid, and in
  a narrow header the notice takes the place of the id. It has one `{#if}` around its text, with
  `in:enter` and `out:exit`: in a nested block, the notice would come with no motion.
- `appQueries.runners` and `loadNoRunnersNotice` serve the pipelines and the jobs: they warn when
  jobs wait and no runner is connected. While the runners load, or when they did not load, nobody
  knows: the notice shows nothing, and the toast of a run says to check the runners.
- `appQueries.server` serves the About section of the account (`user`): the edition and the
  version of the server.

## Repository (`appsRepository`)

- Server: `getServerInfo` (the edition, the version and the image of the runner). Anyone can read
  it.
- Apps: `listApps`, `getApp`, `createApp` (a runner gets `runner` on the workspace, or on each of
  `projectIds`), `deleteApp`, `disableApp`, `enableApp`, `setLabels` (the labels of an admin; an
  empty list removes them), `setCapacity` (the jobs at once of a runner), `setIcon` (the icon of an
  admin: a glyph in a color, an image, or the
  default icon again). The key of a query on one app must end
  with its id: `appMutations.remove` removes these queries, because the server refuses each read
  on a deleted app and the refusal shows a toast.
- Keys and join codes: `createJoinCode`, `revokeKey`, `renameKey` (the runner names its key after
  its machine at the join).
- Runners: `listJobs` (the dashboard widget), `listJobPage` (the jobs of a runner that match a
  state and a text, page after page up to a limit, and `more`), `getRunnerStats` (the last 30 days, or a period), `listRunnerStats` (30 days
  for each runner). The server counts days in UTC: `domain/structs/runner-stats.struct.ts`.
- Credentials: `createToken` (the secret comes one time), `listTokens`, `revokeToken`;
  `addCiIdentity`, `listCiIdentities`, `removeCiIdentity` (`domain/entities/ci-identity.entity.ts`).
  The token types are shared with the personal tokens: `@shared/domain/structs/api-token.struct.ts`
  and `@shared/infrastructure/grpc/api-token.mapper.ts`.
