# `features/apps` — agent guide

The apps of a workspace (`scylla.apps.v1.AppService`). A runner is an app that runs jobs
(`runner`); a CI or a script is an app that does not. One page shows them, with a filter.

**Layer** `features/` · **id** `apps` · **DI keys** `appsRepository`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts`.
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## What it does

- An app has no shared secret. `CreateApp` and `CreateJoinCode` give a join code; the machine
  runs `scylla-runner join <server> <code>`, makes a key pair and sends the public key. The keys
  card lists the keys and revokes one.
- The roles of an app are workspace roles, given with `AccessService.Grant` (see
  `features/access`): a runner needs `runner`.
- The recent jobs of a runner come from `JobService.ListWorkspaceJobs` with its id; its stats come
  from the server (`runner-stats.struct.ts`).
- The runner page keeps the period of its stats in the URL, so that a reload or a link shows the
  same days. A drag of the timeline window changes the URL only at its end: one entry in the
  history, and one request to the server.
- The runner page keeps its open tab in the URL (`?tab=jobs`) too: a link, a reload and the back
  button open the same tab. The header and the tab bar stay at their place when the tab changes.
- The install step has one tab for each of Linux, macOS, Windows and Docker. The command holds the
  address of the server in this browser, because the machine must reach the same address. The
  server gives the image of the runner and its version with `GetCapabilities`, so that the Docker
  command and the update command match the server.
- The connect card makes a join code only after a click. A new code stops the previous code, so a
  page that opens must not stop the install of a machine.
- "Add a runner" is a page, not a dialog: the install command is long, and the user goes to a
  terminal and back. The URL changes to `/runners/<id>/connect` once the runner exists, so a reload
  shows the install step of this runner, not a second runner. A user who leaves before a machine
  joins gets a choice (stay, keep, delete): a runner with no machine is not deleted in the
  background, because a close of the tab is not a choice.
- `appQueries.runners` and `loadNoRunnersNotice` serve the pipelines and the jobs: they warn when
  jobs wait and no runner is connected.
