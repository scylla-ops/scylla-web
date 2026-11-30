# `features/apps` — agent guide

The apps of a workspace (`scylla.apps.v1.AppService`). An agent is an app that runs jobs
(`runner`); a CI or a script is an app that does not. Two pages list them: `agents` and `apps`,
under the folding item "Machines" of the sidebar (a `NavGroup`).

**Layer** `features/` · **id** `apps` · **DI keys** `appsRepository`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts`.
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## What it does

- `presentation/apps.commands.ts`: "Create agent..." and "Create app...", for the search bar.
- An app has no shared secret. `CreateApp` and `CreateJoinCode` give a join code; the machine
  runs `scylla-agent join <server> <code>`, makes a key pair and sends the public key. The keys
  card lists the keys and revokes one.
- The roles of an app are workspace roles, given with `AccessService.Grant` (see
  `features/access`): an agent needs `runner`.
- The recent jobs of an agent come from `JobService.ListWorkspaceJobs` with its id. Its stats come
  from the server (`agent-stats.struct.ts`), for days in UTC: by default the last 30 days, or a
  period (`stats-period.struct.ts`). The server starts a period at the creation of the agent and
  keeps at most 366 days. The web uses the same limits (`periodBounds`).
- "Add an agent" is a page (`ui/NewAgent/`, route `/agents/new`, `CREATE_APP`) in three steps on
  a rail (`AgentStep`): name and access, install, connected. Every entry opens it: the header and
  the empty state of the list, `NoAgentsBanner`, the command bar, the tour. Step 1 chooses the
  projects in one step (`ProjectChooser`: two radio cards, the list shows at once; "Some
  projects" is disabled in a workspace with no project). After "Add agent", the page replaces
  its URL with `/agents/<id>/connect` (`READ_APP`): the same page, at step 2. The route changes,
  so the page mounts again: `new-agent.state.svelte.ts` hands the code of the creation to it (one
  slot), and a new code would stop it. With no hand-over (a reload, "Finish setup", a new join
  code), the page reads the agent, keeps its count of keys, and makes a new code. A user who is
  not the creator and has no `create_join_code` goes back to the agent page.
- The install step (`NewAgent/InstallStep/`) has four tiles (Linux, the default, macOS, Windows,
  Docker) and one command in a `CopyBox` with a footer: the short line of the system and an "i"
  `HoverCard` (`InstallInfo`), the countdown and "New code". The short lines are true for the
  scripts of the server (`install.sh` asks for sudo on Linux only, `install.ps1` needs no admin
  rights). The Windows card shows the two ways to open PowerShell apart. An expired code is faded,
  with "New code" over it. The options row has the jobs at once, the runtime (or, for Docker, the
  socket of the machine) and "Install by hand". Linux and macOS have the same command.
  Under the Linux command, a line tells that `install.sh` adds the user `scylla-agent` to the group
  `docker` (root rights), and that the runtime None (`--container-runtime none`) skips it. With
  None, the line tells that the script does not add it. The line has the size of its longer text
  (`StableLabel`), thus the options row does not move when the runtime changes. The scripts of
  macOS and Windows change no group, and the Docker tile runs no script: they show no line.
  The commands name the server with `--url` or `-Url`, so the address in the command wins over the
  address in the script. The Docker tile uses the image of the server (`appQueries.server`, from
  `GetCapabilities`), replaces a loopback host with `host.docker.internal`, and has no runtime
  choice. Its choice "Run container steps" gives the socket of the machine and a warning. After one
  minute, step 3 shows the command of the logs of the tile. The Windows command reads the log of
  the agent of the user (the install with no admin rights), or else the logs of the service.
  `appQueries.waiting` asks for the app each 2 s until a machine joined with a new key and the
  agent is connected (`hasJoined`). Between these two events, `isJoining` shows "The machine
  joined". A `Button` in a form must have `type="button"`, because the primitive has no default
  type.
- The leave prompt (`leave-prompt.state.svelte.ts`, `LeaveAgentDialog`): at step 2 of an agent
  that never had a machine, while no machine joined (waiting or expired code), a navigation in the
  app (`guardLeave` of `@scylla/core-sdk`: the router, the "Cancel" of the header, back and
  forward) opens a dialog: Stay, Keep agent (the navigation goes on, and a toast offers "Finish
  setup"), Delete agent (`appMutations.remove`, then the navigation goes on). A reload or a closed
  tab shows only the prompt of the browser: nothing is deleted in the background. No prompt at
  step 1, after a machine joined, or for an agent that had a machine.
- The agents page (`components/AgentsList/`) shows four stat cards, filters by state
  (`agent-list.struct.ts`: a running agent is also online), a search on the name and the host name,
  and a table. The access column needs `list_workspace_members`: `appQueries.agentAccess` reads
  the roles of the workspace and of each project (`agent-access.struct.ts`). The sparkline comes
  from `appQueries.agentStats` (one call for the workspace). The stats of the agents need
  `READ_APP_STATS` (`list_agent_stats`), not only `list_apps`: without it, the list and the agent
  page show no stats and ask for none. Disable and delete need `delete_app`. An agent that never
  connected shows "Finish setup" in its status and in its menu; the others show "New join code".
  Both open `/agents/<id>/connect`. A new join code needs `create_join_code`, and the rename and the revoke of a key need `rename_app_key` and
  `revoke_app_key`, as the routes of the server. The server also gives these three to the creator
  of the agent: the page gives them when `createdBy` is the user of the session. The other apps
  have their own page (`AppsList`).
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
- The agent page (`ui/AgentDetails/`, route `/agents/:appId`) has one ViewModel
  (`agent-page.state.svelte.ts`: the permissions, the queries, the tabs and the dialogs). Under the
  header and a banner when it is disabled, it has five tabs (`Tabs` of `@scylla/ui/primitives`):
  Overview, Jobs, Activity, Settings and Machine. The URL keeps the open tab (`?tab=jobs`,
  `agent-tab.state.svelte.ts`); the default tab writes nothing, and a tab that the user may not see
  (Jobs without `list_jobs_by_workspace`, Activity without `READ_APP_STATS`) opens the overview.
  Only the open tab mounts, and it fades in. The header and the tab bar do not move when the tab
  changes. The header has the status pill on the line of the name, and a "…" menu
  (`components/AppHeaderMenu.svelte`): Change the icon…, Finish setup or New join code, Copy the
  ID, Enable, then the destructive items after a separator (Disable…, Delete the agent…). The
  page opens the dialogs of the menu (`AppIconDialog`, `DeleteAppDialog`, the confirmation of
  Disable), so that each tab can open them too. The page of another app has the same header and
  menu. Overview (`AgentOverview/`): what the agent does now (its slots, its running jobs, its last
  contact), the stats row, the 5 recent jobs with "All jobs", and an aside with the machine (one
  line on a phone), the access and the labels, and the jobs of the last 14 days. Jobs
  (`AgentJobs/`): a filter of the states with their counts since the agent joined, a search on the
  server (`AppJobsQuery.text`), and "Show 10 more" (`agent-jobs.state.svelte.ts`,
  `appQueries.jobPage`, which keeps the last list on the screen while the next one loads).
  Activity (`AgentActivity/`): one card with the presets, the timeline, the stats row and the jobs
  per day. Settings (`AgentSettings/`): the access (Change: `runnerChanges` in
  `agent-access.struct.ts` gives the grants before the revokes; `appMutations.changeAccess` sends
  them one by one), the labels, the icon, the jobs at once (read-only: the machine sets it with
  `--capacity`), Disable or Enable, and the delete zone (type the name). Machine
  (`AgentMachine/`): the machine card, the keys (rename, revoke, new join code) and the uninstall
  commands. An empty state gives the next step: Finish setup, Give access, or Open the projects.
  An agent that never said hello shows a connect card with "Finish setup", which opens
  `/agents/<id>/connect`; "New join code" of the menu and of the keys card opens it too. Do not make the code on
  the open of the agent page: a new code stops the code of a machine that installs now. The machine card
  (`AgentMachineCard/`) shows the versions of the agent and of the server as text. When the agent
  is `outdated` or `unsupported` (`needsUpdate`: the server compares the protocols), they are
  badges: warning, or destructive when the server refuses the agent, with the hint in a tooltip.
  Each feature is a badge (`FeatureBadges`): a check for a feature of the agent, a warning with
  the fix in a tooltip for a missing feature (`featureFixOf`: `checkout` on an agent with the
  protocol 2 needs Git, else a new agent). It shows the update commands (`UpdateCommands`) when the
  agent needs an update, or when the releases of the two versions differ (`releaseOf`: a build
  that is not a release adds its commit as build metadata, `0.7.0-rc.1+240da00` or
  `0.7.0-rc.1+dev`, and downloads the same release).
  The labels card (`AgentLabelsCard`, under the access card) shows the labels of an admin
  (`labels`) apart from the labels of the machine (`automaticLabels`: the system, the
  architecture and `container`, from the last hello). Only `SET_APP_LABELS` (`set_app_labels`,
  the admins of the workspace, not the creator of the agent) changes the labels of an admin, in
  a dialog (`AgentLabelsField` of `@shared/presentation/ui`). The agent never chooses its labels.
  The list shows both kinds in a Labels column, the labels of an admin first.
  The icon card (`components/AppIconCard/`, under the labels card) shows only with
  `SET_APP_ICON` (`set_app_icon`, the admins of the workspace). It opens the `IconPicker` of the
  projects, with the default icon of an agent (`bot` on `info`) and the recent colors of
  `features/project`. The page of another app shows the same card, with the default icon of an
  app (`blocks` in grey, `defaultAppIcon`). On the agent page and on the app page, with the same
  permission, the icon of the header is a button that opens the dialog of this card too
  (`AppIconDialog`, which the page owns; `onChange` of `AppIconCard` asks the page to open it). The picker of an app has the Avatar tab (`avatar` of `IconPicker` and
  `IconField`): a glyph avatar that the server draws as an SVG image. "Make an avatar" of the
  card opens the dialog on this tab with a random avatar. `agentIconChoice` opens an image with
  `glyph` on its options, and `agentIconChange` sends nothing for the same avatar.
  `agentProfile` (`presenters/agent-icon.presenter.ts`) gives the icon to `IdentityAvatar`: the
  header, the rows of the list and the cards of a phone. The barrel exports it for the job page
  (`features/jobs`), which shows the icon of the agent of the job.
  `AgentCompatibilityBadge` shows "Update needed" or "Incompatible" in the list and in the header.
  The Machine tab shows the uninstall command for the system of the agent
  (`AgentMachine/AgentUninstallCard.svelte`). A Docker agent reports `linux`, so Linux also shows
  the Docker command. The success rate and the memory follow the
  language of the UI ("95 %", "24 Go" in French): `presenters/agent-figures.presenter.ts`.
- The timeline and the period: `agent-stats.state.svelte.ts` asks for two periods with
  `appQueries.agentStatsOf`: the days since the creation of the agent (the strip of
  `AgentTimeline/`), and the chosen period (the stats row and `JobsPerDay/`). The URL keeps the
  period: `?period=7d|90d|all`, or `?from=YYYY-MM-DD&to=YYYY-MM-DD` after a drag
  (`mappers/period-search.mapper.ts`). The default, 30 days, writes nothing. A drag changes the URL
  only at its end (`timeline-window.state.svelte.ts`). The edges of the window are sliders: an
  arrow moves one day, Shift and an arrow move 7 days. The timeline shows from the day that the
  agent joined. An agent with no ended job shows no timeline: the card shows the last 30 days and
  hatches the days before the creation of the agent. How much the Activity tab shows comes from
  `activityLevel` (`presenters/agent-activity.presenter.ts`): no ended job gives a short block
  with the next step; an agent that joined today gives one line and "See the N jobs"; an agent
  that joined fewer than 14 days ago gives the stats and the chart of each day since, with no
  timeline and no presets. When two presets give the same period, the selected preset stays the
  one that the user chose. The days of the strip fill its width (`timelineStrip` in
  `presenters/agent-timeline.presenter.ts`). The first day and "Today" are in one row that grows
  to the left, so they do not overlap. The window
  is at least 28 px wide (`windowBox`), so its two handles do not cover each other. A disabled
  agent gets a hatched zone after the day that it was disabled. More than 90 days show one bar for
  each week, aligned on the last day (`presenters/jobs-chart.presenter.ts`).
  A day with 3 failed or orphaned jobs or more is an incident: a red dot on the strip.
- The page of another app (`ui/AppDetails/`, route `/apps/:appId`) shows the header (with the
  "…" menu of the agent page), the workspace roles, the activity (the latest sign-in of a credential), the credentials
  (`credentialRows` in `app-credentials.struct.ts`: the tokens, the CI identities and the keys,
  with the expiry states of `@shared/domain/structs/api-token.struct.ts`), the icon card
  (`SET_APP_ICON`), "Add a credential" and the delete zone. The header shows the icon of the
  app. The labels of a credential come from `presenters/credential-labels.presenter.ts`.
- Both detail pages end with `pb-20` (80 px). The `main` of `PageTransition` is `absolute`, thus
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
  `SET_APP_ICON` only: step 1 of "Add an agent" (`NameStep`) and step 1 of "Add an app"
  (`RolesStep`). The editor of the icon is a second screen: `AddAppDialog` puts its content in a
  `ScreenStack`, thus the dialog keeps its size, and Escape goes back first. `CreateApp` has no icon: `withIcon` (`apps.queries.ts`) sends it in a
  `SetAppIcon` just after, in the same action. When only the icon fails, the app stays and one
  error toast says that its icon is not saved. An app has no edit form (no `UpdateApp`): the icon
  card of its page edits the icon. An image goes as bytes at the submit only.
- `appQueries.runners` and `loadNoAgentsBanner` serve the pipelines and the jobs: they warn when
  jobs wait and no agent is connected.
- `appQueries.server` serves the About section of the account (`user`): the edition and the
  version of the server.

## Repository (`appsRepository`)

- Server: `getServerInfo` (the edition, the version and the image of the agent). Anyone can read
  it.
- Apps: `listApps`, `getApp`, `createApp` (an agent gets `runner` on the workspace, or on each of
  `projectIds`), `deleteApp`, `disableApp`, `enableApp`, `setLabels` (the labels of an admin; an
  empty list removes them), `setIcon` (the icon of an admin: a glyph in a color, an image, or the
  default icon again). The key of a query on one app must end
  with its id: `appMutations.remove` removes these queries, because the server refuses each read
  on a deleted app and the refusal shows a toast.
- Keys and join codes: `createJoinCode`, `revokeKey`, `renameKey` (the agent names its key after
  its machine at the join).
- Agents: `listJobs` (the dashboard widget), `listJobPage` (the jobs of an agent that match a
  state and a text, page after page up to a limit, and `more`), `getAgentStats` (the last 30 days, or a period), `listAgentStats` (30 days
  for each agent). The server counts days in UTC: `domain/structs/agent-stats.struct.ts`.
- Credentials: `createToken` (the secret comes one time), `listTokens`, `revokeToken`;
  `addCiIdentity`, `listCiIdentities`, `removeCiIdentity` (`domain/entities/ci-identity.entity.ts`).
  The token types are shared with the personal tokens: `@shared/domain/structs/api-token.struct.ts`
  and `@shared/infrastructure/grpc/api-token.mapper.ts`.
