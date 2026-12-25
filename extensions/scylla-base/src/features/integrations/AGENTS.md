# `features/integrations` — agent guide

The connections of a workspace to GitHub and GitLab, the callback of the GitHub install, the
repository page of a project, the new project page linked to a GitHub repository, the GitHub App of a self-hosted server (the instance page "Git
providers" and the callback of the manifest flow), and the data layer of the Git integration:
the connections, the repository links, the merge rules, the commit reports and the App.

**Layer** `features/` · **id** `integrations` · **DI keys** `vcsConnectionRepository`,
`repositoryLinkRepository`, `mergeBlockRepository`, `vcsReportRepository`,
`pipelineSourceRepository`, `vcsAppRepository`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts` (it reads
  `workspaceQueries.mine` of `workspace` after the GitHub callback, and `projectQueries.lookup`
  of `project` to name the project that has a repository in the link picker).
- Must never import `pipeline` or `triggers`: they import this module, and the module graph has
  no cycle. The names of the reports come from the merge rules (`ListMergeBlocks` gives one row
  with its context for each pipeline on GitHub), not from the pipelines. The pipeline files and
  the source of a project come from a client of `PipelineService` of its own
  (`pipelineSourceRepository`). A move of the source refreshes the queries of `pipeline` and
  `triggers` by their roots (`['pipelines']`, `['pipeline']`, `['triggers']`), written in
  `pipeline-source.queries.ts`: change them there when those keys change.
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## Public API — `index.ts`

```typescript
type VcsProvider, VcsProviderInfo, VcsConnectionEntity, ConnectionState, DeliveryMode
type RepositoryLink, ReportMode, PipelineSource, GitRef, GitRefKind
type MergeBlock, MergeBlockState, VcsReport, ReportState, JobReports
integrationsUrl(workspaceSlug, connectedId?)
repositoryLinkQueries                 the link of a project and its refs, for the pipeline and
                                      trigger pages; byWorkspace: the links of a workspace
vcsReportQueries, vcsReportMutations  the reports of jobs and their retry, for the pages of `jobs`
```

`repositoryLinkQueries` crosses the barrel: the pages of `pipeline` (the Run dialog, the filters
of the jobs, the page of a file pipeline) read the link and its refs, and the trigger pages of
`triggers` read the link (the Git kinds need one, and the provider names the pull request). They run outside the route
guard of this module, so `byProject` and `refs` check `READ_REPOSITORY_LINK` on the project with
`can(...)` (`shell/__test__/feature-permissions.test.ts`). The pages of `jobs` read
`vcsReportQueries` (the reports of the jobs it shows, under its `READ_JOB` routes) and retry a
report with `vcsReportMutations` (`UPDATE_JOB`: `retry_job_report` is in the cell `jobs.edit`).
`vcsReportQueries.byJobs` puts a `version` in its key: the server changes a report in the
transaction that changes its job, thus a caller gives the status of the job, and a new status
reads the reports again at once.

Never add: `integrations.module.ts`, pages, components.

## Data contract

One repository for each gRPC service of `scylla/integrations/v1`, and one for `VcsAppService` of
`scylla/platform/v1`.

`VcsConnectionRepository` — `domain/repository/vcs-connection.repository.ts`:

| Method | Returns |
|---|---|
| `getProviders(workspaceId)` | `VcsProviderInfo[]` — GitHub, then GitLab, and why one is not available |
| `listByWorkspace(workspaceId)` | `VcsConnectionEntity[]` — every page, oldest first |
| `getById(id)` | `VcsConnectionEntity` |
| `startGitHubInstall(workspaceId)` | `GitHubInstall` — the authorize page of the App, with a state of 10 minutes |
| `completeGitHubInstall(CompleteGitHubInstallInput)` | `CompletedGitHubInstall` — the connection, the authorize page of GitHub (`AUTHORIZATION_REQUIRED`), or the installations to choose (`choose`) |
| `connectGitLab(ConnectGitLabInput)` | `CheckedGitLabConnection` — the connection and the warnings |
| `replaceGitLabToken(ReplaceGitLabTokenInput)` | `CheckedGitLabConnection` |
| `deleteById(id)` | `void` |
| `listRepositories(ListProviderRepositoriesInput)` | `ProviderRepositoryPage` — one page, for a `projectId` or, before the project exists, a `workspaceId` |

`RepositoryLinkRepository` — `getByProject` (`null` with no link), `listByWorkspace` (the links
that the caller can read, in one `ListRepositoryLinks`), `link`, `update` (sends only
the fields that are set), `unlink`, `testDelivery`, `listRefs` (one page).
`MergeBlockRepository` — `listByProject`, `set`. `VcsReportRepository` — `listByJobs` (at most
100 jobs, no call for none), `retry`. `PipelineSourceRepository` — on `PipelineService`:
`listFiles` (the files of the head of the default branch, with no text: their errors and the
sections of `on`), `setSource`.

`VcsAppRepository` — `domain/repository/vcs-app.repository.ts`: `get` (`null` with no App),
`startGitHubManifest(organization)` (the page of GitHub and the manifest, with a state of one
hour; an empty organization is the account of the person), `completeGitHubManifest`, `remove`.

The inputs and the result types are in the entity files of `domain/entities/`. A value of the
wire that this build does not know: a connection of an unknown provider is not in a list, and one
connection of an unknown provider is `UNSUPPORTED_RESPONSE`. An unknown connection state reads as
`needs_attention`, an unknown merge rule state as `failed`.

## Layout

```
integrations.module.ts                 the routes and the DI wiring (private)
index.ts                               public API
domain/
  structs/vcs-provider.struct.ts       VcsProvider, VcsProviderInfo
  entities/vcs-connection.entity.ts    VcsConnectionEntity, its inputs, ProviderRepository,
                                       tokenExpiresSoon
  entities/repository-link.entity.ts   RepositoryLink, its inputs, GitRef
  entities/merge-block.entity.ts       MergeBlock, SetMergeBlockInput
  entities/vcs-report.entity.ts        VcsReport, JobReports
  entities/vcs-app.entity.ts           VcsAppEntity, GitHubManifest, CompleteGitHubManifestInput
  structs/github-organization.struct.ts   the login of a GitHub organization and its issue
  structs/pipeline-files.struct.ts     PipelineFiles, FoundPipelineFile, PipelineFileIssue,
                                       blockingIssues
  repository/                          one interface for each service
infrastructure/                        Default*Repository and grpc-*.mapper.ts, one for each service,
                                       and the pipeline source on PipelineService
presentation/
  integrations.commands.ts             "Connect GitHub", for the search bar: it opens settings/integrations
  vcs-connection.queries.ts            the connections: reads and writes
  repository-link.queries.ts           the link of a project, its refs
  merge-block.queries.ts               the merge rules of a project
  pipeline-source.queries.ts           the pipeline files of a project, the move of its source
  vcs-report.queries.ts                the reports of jobs
  vcs-app.queries.ts                   the GitHub App of the server: read, manifest flow, remove
  messages/                            integrations, connect-github, connect-gitlab, repository,
                                       merge-block, pipeline-source, git-providers, new-project
  presenters/connection.presenter.ts   the texts of a connection row: kind, count, events, state
  presenters/connection-errors.presenter.ts   the refusal codes and the warnings, in words
  presenters/integrations-url.presenter.ts    the URL of the page, the `connected` parameter, the
                                              URLs of the new GitHub project and its `connection`
  presenters/repository-link.presenter.ts     the texts of the repository page: events line,
                                              state of the link, what an unlink stops, refusals
  presenters/merge-block.presenter.ts  a merge rule: its switch, state, page, steps by hand
  presenters/pipeline-files.presenter.ts      the files of a branch: heading, state of each
  presenters/vcs-app.presenter.ts      the App: its line, its last webhook, the refusals of the
                                       manifest flow
  ui/Integrations/                     the page, its ViewModel, the provider cards, the table
  ui/ConnectGitHubDialog/              the permissions of the App, then the authorize page of GitHub
  ui/ConnectGitLabDialog/              the guide, the token field, the result of the check
  ui/GitHubCallback/                   the page where GitHub sends the browser back, and the
                                       choice of an installation
  ui/Repository/                       the repository page of a project, its ViewModel, the
                                       repository card, the reports card, the pipeline source
                                       (card, file list, move dialog, its state), the merge
                                       rules (card, row), the unlink dialog
  ui/LinkRepositoryDialog/             the link dialog of a project, on the picker
  ui/NewGitHubProject/                 the page projects/new/github: the repository step, the
                                       details step (the icon, the name, the description, the
                                       group: `loadGroupField` of project), their state (create
                                       with the icon and the group, link, source, reports). The
                                       `?group=` of the page stays for « Back » and the GitHub
                                       install
  ui/repository-picker.state.svelte.ts the picker: connection, search, repositories, choice
  ui/RepositorySearch.svelte           the connection select and the search field of the picker,
                                       and whose repositories a GitHub connection shows
  ui/RepositoryOptions.svelte          the radio list of the repositories of the picker
  ui/GitProviders/                     the instance page: the creation form, the App block, the
                                       remove dialog, the post of the manifest to GitHub
  ui/GitHubManifestCallback/           the page where GitHub sends the browser after the creation
  ui/ProviderTile.svelte               the mark of a provider in a square
  ui/ProjectRepositoryLine/            the repository of a project, on its card of the projects page
widget-injections/project-card/        fills the zone `cardSubtitle` of `project`
```

## Routes & nav

| Mount | Path | Permission | Component |
|---|---|---|---|
| `workspace` | `settings/integrations` | `VIEW_INTEGRATIONS` | `IntegrationsPage` |
| `personal` | `integrations/github/callback` | none (`UNGATED_PAGES`) | `GitHubCallbackPage` |
| `project` | `settings/repository` | `READ_REPOSITORY_LINK` | `RepositoryPage` |
| `workspace` | `projects/new/github` | `CREATE_PROJECT` | `NewGitHubProjectPage` |
| `admin` | `git-providers` | `MANAGE_GIT_PROVIDERS` | `GitProvidersPage` |
| `personal` | `integrations/github/manifest` | none (`UNGATED_PAGES`) | `GitHubManifestCallbackPage` |

Nav: section `workspace`, group `settings`, order 61 (after General). The callback has no
permission: the server checks the state, which is bound to the workspace and to the user that
started the install. The repository page is the link "Settings" of the project section, order 90
(the last one). The trigger editor of `triggers` sends "Link a repository first" to it. The
Git providers page is in the section `instance`, order 40, after Extensions, under the heading
Integrations. The manifest callback
has no permission for the same reason as the install callback: the server checks
`complete_git_hub_manifest` and the state, which is bound to the admin that started the flow.
The new GitHub project page is a step of `projects/new` of [project](../project/AGENTS.md),
which links to it by its path: that module cannot import this one.

## Rules that bite here

- **The buttons that change a connection need `MANAGE_VCS_CONNECTIONS`.** A reader sees the
  page, the connections and the links to the provider, but the connect buttons are inert and the
  row menu has no Replace token and no Disconnect. A connection with no item has no menu button:
  `RowActions` keeps its place.
- **The events of a connection are the second line of "Repositories"**, in a card too: the table
  has no Events column, thus its actions are in view at 1024 px. The label is short ("Every
  5 min") and its `title` holds the whole sentence.
- **A GitLab token passes through once.** The dialog clears the field after the call, the
  mutation does not keep it, and no toast, log or cache gets it. A refusal shows under the
  field (`meta.showsOwnError`), in the words of `connection-errors.presenter.ts`.
- **ConnectGitLab checks and saves in one call.** There is no "check only" RPC: the dialog shows
  the result of the check (account, scopes, expiry, projects, warnings) after the save.
- **The GitHub callback runs outside a workspace.** It reads the values of the redirect from
  the query string, sends them one time (a used state is refused), then opens the page of the
  workspace of the new connection with `?connected=<id>`. The page shows the next step for this
  connection until the user dismisses it.
- **The callback has four cases.** The start goes to the authorize page of the App, not to the
  install page: for an account that has the App, the install page opens the settings of the
  installation and never comes back. After this authorize page (a code and a state, no
  installation), the server gives a `choose`: the installations that the user sees on GitHub
  and that the workspace does not have, each with its authorize page (`connectUrl`), and the
  install page (`installUrl`). The page shows them in `GitHubInstallChoice`; with none, the
  browser goes to the install page. An install on an account where the App is installed comes
  back with no code: the server gives the authorize page of GitHub, and the browser goes there.
  GitHub comes back from an authorize page of an installation with a code and a state that
  carries the installation (`<state>.<id>`). A change of the installation on GitHub comes back
  with no state: the page sends the code and the installation, and the server refreshes the
  connection, then the page opens Integrations with no `connected`. Any refusal of that refresh,
  or no code, shows "Your changes on GitHub are saved", never an error: the change is saved on
  GitHub.
- **The cell "Events" is short** ("Every 5 min", `eventsLabel`): its header and its icon say the
  rest, and its `title` holds the whole sentence (`eventsTitle`). The repository page has neither,
  thus it keeps "Polling every 5 min" (`pollingEvery`).
- **A GitHub App with no webhook polls.** The link has the reason `APP_HAS_NO_WEBHOOK`: the
  events line says it, and the test webhook says it in words, not with the text of the server.
- **GitHub Enterprise Server and GitLab self-managed come later** (user decision 4): their cards
  and the self-managed choice of the GitLab dialog are disabled, with "Later".
- **The buttons and the controls of the repository page need `MANAGE_REPOSITORY_LINK`** on the
  project: link, unlink, the test webhook and the reports switch. A reader sees the link, the
  events and the reports, with the controls inert.
- **A link has no report mode.** The provider sets it: a check run on GitHub, a commit status on
  GitLab. The reports card tells how the provider shows the reports, with no choice.
- **A test webhook is not an error toast.** `testDelivery` has `meta.showsOwnError`: the card
  shows the result beside the events line. A server that does not serve TestDelivery yet answers
  `UNIMPLEMENTED`, and the card says "This server can't test the webhook yet."
- **"Enable again" is the test webhook.** GitLab turns a disabled webhook on again when a test
  delivery passes, and the server goes back to webhook mode when the test arrives.
- **The pipeline source changes only after the dialog.** The radio keeps the current source; a
  choice opens the move dialog, which lists the files of the default branch with their errors
  before a move to the files. A refusal shows in the dialog (`meta.showsOwnError`). The files
  are read only for a project on files, or while that dialog is open. A move to the files keeps
  the Scylla pipelines: the dialog says that their Git triggers wait for an admin, and that a
  file with the key of a Scylla pipeline takes its check.
- **The switch of a merge rule is the rule on the provider, not the wanted value.** A rule that
  needs a permission or is not possible shows off; a failed change keeps the value before it
  (decision 110 of the core: a refusal changes nothing on the provider). A click sends the
  value again, so it is also the retry after a grant. One change at a time: the other switches
  wait, and the answer replaces its row before the list reads the provider again.
- **Only a file pipeline becomes a required check in a project of files.** A pull request
  reviews its file, not a Scylla pipeline. The row of a Scylla pipeline (`pipelineSource` of the
  `MergeBlock`) stays with its switch off, the reason, and "Export to file" (the edit page with
  `?export=file`, `UPDATE_PIPELINE`): `mergeRuleView` gives `fileOnly`. A rule that is on still
  turns off (`MERGE_BLOCK_FILE_ONLY` refuses only a new rule).
- **GitHub has one rule for each pipeline, GitLab one for the project** (no `pipelineId`).
  "Needs permission" gives the page of the grant (GitHub installation, GitLab members) and the
  steps by hand, with the check to copy on GitHub.
- **The link has no "change" and no default branch to set.** `UpdateRepositoryLink` changes only
  the reports and the polling. To use another repository, a person unlinks, then links.
- **A new GitHub project creates, then links.** The server has no call that does the two. The
  page sends `CreateProject`, `LinkRepository`, then `SetPipelineSource` only for the files and
  `UpdateRepositoryLink` only when the reports are off: the link starts on the editor with the
  reports on. The page keeps the id of the project, so after a failed step "Try again" sends only
  the steps that did not pass, and makes no second project. The error shows beside "Try again",
  with a link to the repository page of the project.
- **The repositories of a project to create are listed by the workspace.**
  `ListConnectionRepositories` takes a `workspaceId` in place of a `projectId`; the server then
  checks the permission on the workspace. The list refetches when the tab gets the focus again,
  so a repository added on GitHub shows when the person comes back.
- **The GitHub install comes back to the page that started it.** `startGitHubInstall` with a
  `returnTo` keeps the path in `sessionStorage`; the callback takes it one time and opens it with
  `?connection=<id>`, and the new GitHub project page shows this connection first. With no
  `returnTo`, the callback opens Integrations.
- **A failed load of the picker is not an empty list.** `connectionsFailed` and `repositoriesFailed`
  stay true while the query runs again: the link dialog and the new GitHub project page show an
  `ErrorState` with a retry.
- **The picker lists only the active connections.** A connection that stopped cannot list its
  repositories. A repository of another project shows, but cannot be picked.
- **The manifest goes to GitHub in a form post.** `StartGitHubManifest` gives the page of GitHub
  and the manifest; the page renders a hidden form with the field `manifest`, and its attachment
  posts it. GitHub sends the browser to `/integrations/github/manifest?code=…&state=…`, and the
  callback sends the values one time, then opens the Git providers page of the active workspace
  (else of the first workspace).
- **The App of the settings is read only.** On a server with `SCYLLA_GITHUB_APP_*` (the cloud),
  `GetVcsApp` gives the App with `managedBySettings`: the page shows it with no form and no
  Remove. The nav link cannot hide by data: only the instance admins see it.
- **The repository of a project card is one read for the workspace.** `ProjectRepositoryLine`
  runs `repositoryLinkQueries.byWorkspace`: each card of the page reads the same list. A write of
  a link refreshes it (`invalidate` of `repository-link.queries.ts`).
- **The ProviderMark of `@shared` draws the marks** (`github`, `gitlab`). Lucide has no brand
  icon.

## Before done

`pnpm typecheck && pnpm lint && pnpm depcruise && pnpm depcruise:cycles && pnpm i18n:collisions`
— all clean. New strings: `pnpm extract && pnpm compile`, then the French text in
`locales/fr/messages.po`.
