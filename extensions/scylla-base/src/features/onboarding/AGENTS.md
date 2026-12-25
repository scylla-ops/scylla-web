# `features/onboarding` — agent guide

The welcome dialog, the guided tours and the release notes. The dialog shows 3 use cases (the
starters of a new pipeline: tests at each push, a Docker image, a deploy), then 4 key features,
then offers the 3 main tours. A tour is a card that moves across the app and points at the element
the user must use next. Each tour has 6 steps or fewer. The release notes are the text of each
version (`presentation/release-notes.ts`): the page `/<workspace>/help/changelog` shows them all,
and the "What's new" dialog of the shell shows the highlights of one version.

**Layer** `features/` · **id** `onboarding` · **DI key** `onboardingRepository`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts`.
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## Public API — `index.ts`

```typescript
loadOnboardingTour   // loader of OnboardingTour.svelte
startTourById        // starts a tour at its first step from anywhere
RELEASE_NOTES        // the notes of each version, the newest first
LATEST_RELEASE       // RELEASE_NOTES[0]: the "What's new" dialog opened again, the hint of its menu entry
ANNOUNCED_RELEASE    // the notes of ANNOUNCED_VERSION: the "What's new" dialog that opens by itself
ANNOUNCED_VERSION    // the version of the flag of the dialog: bump it to open the dialog again
ReleaseNote, ReleaseHighlight
highlightAction      // reactive: what the link of a highlight does, or null for a user who may not use it
releaseDate          // the day of a release in the language of the interface (the description of the dialog)
```

The shell mounts `OnboardingTour` in `LaunchOverlays`, **after** the "What's new" dialog. Never
show both. The module adds the page `/<workspace>/help/tours` (`HelpPage/Help.page.svelte`): the
tours, the welcome dialog again and the docs. Its link is in the `help` nav section of the shell,
and "Help & tours" in the user menu opens it.
The module also adds `/<workspace>/help/changelog` and `/<workspace>/help/changelog/:version`
(the same page, scrolled to one version), the link "Release notes" of the `help` section, and one
row of the command bar per version (`release-notes.commands.ts`). The pages need no permission:
they call no backend. A link of a highlight that needs a permission hides for a user who lacks it.
Never add: `onboarding.module.ts`, a component.

## Data contract

`OnboardingRepository` — `domain/repository/onboarding.repository.ts`:

| Method | Returns |
|---|---|
| `getStatus(userId)` | `OnboardingStatus` — `not-started` when nothing is stored |
| `saveStatus(userId, status)` | `void` |

`OnboardingStatus` (`domain/structs/`): `not-started` (the welcome dialog shows) ·
`in-progress` (`tour` id, `step` id) · `finished` (the end dialog of `tour` shows) · `completed`
· `skipped`. Every status but `not-started` can hold `subject` (the runner, the project and the
pipeline that a tour created). Every status can hold `done` (the ids of the finished tours) and
`declined` (the ids of the tours whose page offer the user turned down). All of them carry over
from one tour to the next. A status saved before the tours has no `tour`: the state finds the tour
that holds its step.

`DefaultOnboardingRepository` reads and writes `localStorage` (key `onboarding:<userId>`, the id
that `features/login` stores), and the key `onboarding` of `platform/user-state` sends the status to
the server. `getStatus` waits for `whenLoaded` and then reads only the local copy, so a `storage`
event cannot move the tour back. A failed read with no local copy rejects with `UNAVAILABLE`: a
failure is not a new person, so the welcome does not show. A merge of the status writes the local
copy and dispatches a `storage` event, so the tour reads it again. `mergeStatuses` keeps the union
of what two devices did.

## Layout

```
onboarding.module.ts                 DI wiring (private; registry only)
index.ts                             public API: the loader
domain/
  structs/onboarding-status.struct.ts    the status and its transitions: currentStepId, startTour,
                                         advanceTour, rewindTour, previousStepId, closeTours,
                                         doneTours, rememberSubject (pure)
  repository/onboarding.repository.ts
infrastructure/
  default-onboarding.repository.ts       the local copy (any `Storage` in a test) and the key of `userState`
  stored-onboarding.mapper.ts            JSON ↔ status, tolerant
presentation/
  onboarding.queries.ts              status query + save mutation (optimistic)
  release-notes.ts                   THE notes: each version, its highlights (the cards) and its
                                     changes by area (the lines). ANNOUNCED_VERSION
  highlight-target.ts                highlightAction: a page, the administration, the command bar,
                                     the search tour or a new pipeline, and who may use it
  release-notes.commands.ts          the rows of the command bar: one per version
  messages/release-notes.messages.ts the texts of the release notes page
  presenters/release-notes.presenter.ts   releaseNotesView (the kind filter and the search: the
                                     cards, the lines, the counts), searchSummary, releaseDate,
                                     versionLabel, the badges of a line
  messages/onboarding.messages.ts    every string (tour-steps.registry.ts uses them)
  presenters/tour.presenter.ts             what the overlay shows (tourView), step count, offline runner
  presenters/intro.presenter.ts            the slides (the use cases, then the key features), the
                                           tours a user can start
  presenters/tour-placement.presenter.ts   card placement, dim path, connector path
  ui/OnboardingTour/                 root (loaded by the shell) + its test, and its parts:
    tour-steps.registry.ts                    THE tours (TOURS) and their steps: text, anchors,
                                              the repeated button, what moves each step on
    tour-tracking.attachments.svelte.ts  trackTourStep (rAF + click listener), readAction, pressable,
                                         blockPage, portalToBody, holdPointer, holdDialogs,
                                         holdKeyboard, markTourActive
    onboarding-tour.state.svelte.ts  ViewModel: status, tour, current step, previous, skip,
                                     mutation events; createTourLauncher (used by the help page)
    TourSpot.svelte                  one spot step: tracking, spotlight, card
    TourSpotlight.svelte, TourCard.svelte, TourIcon.svelte
    IntroDialog/                     the welcome dialog: IntroDialog.svelte (the stable dialog) and
                                     IntroSlides.svelte (the slides, made again at each opening)
    IntroIllustration.svelte, TourChooser.svelte   the parts of the welcome dialog
    SkipTourDialog.svelte, FinishTourDialog.svelte
    TourOffer.svelte                 the offer of a tour on the first visit of its page
  ui/HelpPage/Help.page.svelte       the help page: every tour (Start / Restart), the welcome
                                     dialog again, the docs
  ui/ReleaseNotes/                   the release notes page and its test:
    release-notes-page.state.svelte.ts   ViewModel: `?q=` and `?type=` in the URL, the version
                                         that the reader is in
    version-link.effect.svelte.ts    the version of the address: each link from outside the page
    reveal-version.attachments.svelte.ts  a link to a version: the scroll, and the highlight of its
                                         header
    VersionIndex.svelte              the versions on the left (followSections of @scylla/ui)
    PhoneFilters.svelte              below 56rem: the versions and the kinds as two Selects
    VersionSection.svelte, VersionHeader.svelte, ChangeRow.svelte
```

## Release notes

- **A new version is a new entry at the top of `RELEASE_NOTES`**: its day, title, summary, the
  highlights (2 to 4 cards, 6 at most for a large version, as 0.7.2, 0.8.0 and 0.8.3; a `cta` when a
  page or an action shows the feature) and the changes by area (`added`, `changed`, `fixed`). The
  text is the natural French product voice in the French catalog. The page, the index, the
  counts, the command bar and the dialog follow.
- **A highlight keeps its `id` and its `since` for ever**: they are the key of its "seen" flag
  (`whats-new-seen:<since>:<id>`, in the shell). A highlight with `navUrl` puts a "New" badge on
  that sidebar link until the user opens it.
- **The dialog opens again at launch only when `ANNOUNCED_VERSION` changes.** A small version
  keeps it (0.7.4 to 0.7.7 kept 0.7.3; 0.8.0 and 0.8.3 changed it): a person who dismissed the dialog sees
  it again only from the user menu or the command bar, and the new highlights get no sidebar
  badge.
- **The dialog that opens by itself shows `ANNOUNCED_RELEASE`**, also when a minor version is
  newer: a person who did not open the app since the announcement still gets it. The dialog opened
  again from the user menu or the command bar shows `LATEST_RELEASE`.
- **A kind filter shows lines only**: the cards tell the story of a version, not a kind of change.
  The search reads the cards (the text of the link only when the user sees it) and the lines. It
  also reads the title and the summary of a version: a version that matches there and nowhere else
  shows whole.
- **A jump keeps the page still.** A click in the index or in the list of a phone scrolls to the
  version, writes it in the URL (`replace`, the query stays) and in the breadcrumb, and the index
  stays on it until the scroll ends (`hold`). `:version` is an `inPageParams` param: the page
  stays mounted. A click with Ctrl, Cmd, Shift or Alt is left to the browser.
- **A link from outside the page acts as a link that opens it.** The command bar, the dialog, Back
  and Forward change `:version` while the page shows: `followVersionLink` sees it, and the page
  scrolls to the version with the highlight and the `hold` of a jump (to the top with no version).
  The address that a jump writes is not a link: the page does not scroll twice. The search and the
  kind stay, and go back in the URL; they go only when they hide the version of the link. A link
  to the version that the address names already does not scroll: the router sees no change.
- **The command bar lists the versions from the newest**, as the page (`order` of a command).

## How a step moves on

Each step in `tour-steps.registry.ts` declares its `targets` (anchors, the card points at the first
one) and its `advance`:

| `advance.on` | Fires when |
|---|---|
| `next` | the user clicks Next |
| `click` | the user clicks inside the anchor (capture listener on `document`) |
| `appear` | the anchor resolves to an element (checked on each frame) |
| `mutation` | a mutation with that key succeeds in the query client's mutation cache |
| `gone` | the anchor was there and is now gone (checked on each frame) |

`action` repeats a button of the page in the bottom-right corner of the card. Give it only to a
step that asks for a click on a real button, never on a card, a row or a run square. The copy
reads the label (`aria-label`, else the text) and the disabled state of the real button on each
frame, and a click on it calls `click()` on the real button, so the step moves on as if the user
clicked the page. `action.label` replaces the label (the runner step says “Runner”, the step of the triggers “Open the
menu”: the name of the real button holds the name of the pipeline).
`action.ready` replaces the title and the body once the real button is enabled. `action.absent`
replaces the body while the real button is not on the page (the form of a new project). With
`action.permission` (Run, and the menu that holds Triggers), `absent` shows for a person who does
not hold this permission, and only for this person: a project with no pipeline has no button too,
and the menu of a pipeline can be there with no Triggers in it. Without an `action`, the card shows Next (Finish on the last step) when the step
moves on with Next.

`nextWhen` shows a disabled Next until its condition is met; the user still clicks Next (the
runner step does not move on by itself when the runner comes online). An `appear` condition works
in the two directions: Next goes off again when the element goes (a name that the user clears, with
`filled(selector)`). The step's `waiting` line shows only while Next is disabled. `fallback` names
the step to go back to when the first target stays absent (a dialog the user closed). It can be a
function of the subject. Without a fallback, the card waits in a corner and the page stays usable:
the tour never blocks.

Three flags change the card and the page (`picked` is a fourth field, see **Hold**):

| Flag | Effect |
|---|---|
| `holdsDialog` | the step lives in a dialog: only Skip leaves it (see **Hold**), and Previous lands on the `fallback` of the step before, because no action opens a dialog again |
| `noPrevious` | Previous is off, because the step before made something that the user must not make again (the runner) |
| `keepClear` | an anchor inside the target that the user must reach: the card stays off it (the name field, on a phone) |

## Anchors

Anchors are attributes on the real elements, never CSS classes:

- `data-tour="…"` in the features: `runners`, `runner-details`, `runner-status` (+ `data-online`),
  `add-runner-page`, `add-runner-form`, `app-join-code`, `runner-open` (the "Open runner" button), `projects`,
  `regular-project` (the card of a regular project on `/projects/new`), `add-project-form` (the form
  of `/projects/new/regular`), `project-card` (+ `data-project-id`), `pipelines` (+ `data-project-id`), `pipeline-editor`,
  `pipeline-submit`, `pipeline-history` / `pipeline-actions` (+ `data-pipeline-id`,
  `data-pipeline-name`, `data-last-status`), `pipeline-run`, `job-details`, `triggers`,
  `trigger-general`, `trigger-when`, `trigger-submit`, `secrets`, `roles-list`, `role-new`,
  `role-details`, `role-permissions`, `role-submit`, `members`, `members-add`, `command-bar-trigger` (the
  search button of the top bar; the `search` tour shows the command bar and needs no permission,
  and its page offer shows on `/dashboard`). A wrapper with
  `class="contents"` has no box: `measure` takes the union of its children.
- `data-part="…"` in `@scylla/ui` (generic parts): `feature-header-new`, `data-table-row` (a row in
  a table and a card below the width of a table), `row-actions-menu` (the menu button of a row, in
  the `pipeline-actions` cell). The step "Open the triggers" points at this button, not at the item:
  the item is in a portal, and only while the menu is open.
- `data-nav-url` on the core's sidebar links, `data-nav-group` on its folding groups,
  `data-item-id` on `StatusBar` segments and on the bars of `PipelineChart` (the history of the pipelines), and the `data-slot` of the primitives: the sidebar, the
  inset and the dialogs.
- The step "Name your project" points at the card of a regular project on `/projects/new`, then at
  the form of `/projects/new/regular`: one step for the two pages keeps the tour at six steps. While
  the card shows, `action.absent` tells the user to click it.
- The runner steps use the runners page (`/runners`, `data-tour="runners"`) and the page of a new
  runner (`/runners/new`: its form `add-runner-form`, then `/runners/<id>/connect`). The run-command
  step points at the whole page (`add-runner-page`): the join code goes away when the runner
  connects, and a step that points at it gets lost. While no machine joined, a navigation away
  asks to keep or delete the runner (`features/apps`). The
  "Runners" link is in the group "Machines", which can be folded: the step points at the group
  until the link shows. On a phone the sidebar is a sheet: the step points at the menu button of
  the top bar (`data-sidebar="trigger"`) until the sheet shows the group.

Removing or renaming one of these breaks a step without a type error. `tour-steps.test.ts` pins
the anchors that carry logic.

A saved tour can hold the id of a removed step. `REPLACED_STEPS` in `domain/structs/onboarding-status.struct.ts`
gives the step that took its place (`connect-agent` to `agent-page`). When you remove or rename
a step, add its id there.

The mutation keys come from the barrels: `CREATE_APP_MUTATION_KEY` (`apps`),
`CREATE_PROJECT_MUTATION_KEY` (`project`), `CREATE_PIPELINE_MUTATION_KEY` and
`RUN_PIPELINE_MUTATION_KEY` (`pipeline`), `CREATE_TRIGGER_MUTATION_KEY` (`triggers`),
`CREATE_SECRET_MUTATION_KEY` (`secret`), `CREATE_ROLE_MUTATION_KEY` (`roles`). The input of
the run is `{ pipelineId, ref? }`: the step reads `pipelineId` from it.

## Behaviour on the page

- **Go and Previous.** A step that asks for a click in the menu has `go`: the card shows Go,
  which advances the step and opens that page. Previous always shows; it is greyed out on the
  first step and on a `noPrevious` step. A lost card keeps it. It opens the page of the previous step, or, for a step with no
  `page`, the page that the user was on when they left it (kept for this visit only). `back`
  replaces `page` for Previous (the project pick goes back to the list). After Previous, an
  `appear` step waits until its element is gone once: the page that the user leaves still shows
  it for a moment, and the step must not move on again at once.
- **On top.** The card, the ring and the page offer use `z-[200]`, the blocker `z-[195]` and the
  Skip confirmation `z-[210]`: above every dialog of the app (`z-50`). The dim stays at `z-40`,
  under the dialogs. The page offer hides while a dialog shows.
- **Focus and messages.** When no control has the focus, the card of the step takes it, also when
  the page takes the control away some time after the step changed. While a tour runs,
  `markTourActive` moves the toasts to the top of the window: the card is often in their corner.
- **Hold.** On a `holdsDialog` step, `holdDialogs` sets `dialogHoldStore` of `@scylla/ui`. Every
  `ScyllaDialog` then keeps open on Escape and on a click outside, hides its close button and each
  control with `data-dialog-dismiss` (Cancel, Close), and stops its focus trap. `holdKeyboard` loops
  Tab over the targets and the card, so that the keyboard reaches Skip, and stops the search
  shortcut (Cmd or Ctrl + K) for the whole tour. A refused Escape or outside click calls `dialogHoldStore.onBlocked`, which opens the
  Skip confirmation (Continue keeps the dialog, Skip marks the tour skipped). `step.picked` names the step
  that follows when the dialog closes because the user opened a result (the search tour: the bar
  closes, the app goes to the page, the tour goes on there). The tour clears the hold at its end and before
  Previous closes the dialog. The Skip confirmation is not a `ScyllaDialog`, so Escape closes only
  the confirmation. `markTourActive` sets `data-tour-active` on `<html>`: a corner widget of a host
  build hides with it.
- **Placement.** `placeCard` takes the first side with room and no overlap: right, below, left,
  above. A step with `side` tries this side first: the step "Open the triggers" has its card above
  the button, because the menu opens below, and the card must not move when the user opens it. The
  card can still move when this side has no room, or when the menu opens above. If no side is
  free, it takes the place that covers `avoid` the least (the open menus and lists, the
  `keepClear` of the step), then the target, then the other targets of the step. The card moves at
  once to the place of the final box of the target, and the connector shows only when the ring
  stops.
- **Holes.** Each target has a hole in the dim. Two holes that overlap become their bounding box,
  because the even-odd rule fills a hole inside a hole. A target that a scroller hides has no hole.
  The ring of a clipped target stops at the edge of its scroller.
- **Page offer.** A tour with `offer` shows a small card in the bottom right corner of its page
  (`offer.path`, without the workspace slug): "First time here?", Start and Not now. It shows
  only when no tour runs and no dialog of the tours shows, and only for a tour that the user may
  start and that is not in `done` or `declined`. Start begins the tour at `offer.step`, with
  the subject that the path gives (the project, the pipeline). Not now adds the tour to
  `declined`: the card does not come back, the help page still starts the tour. `offer.needs`
  holds the card until an element shows (the run tour needs a pipeline). A global Skip does
  not stop the page offers.
- **Blocking.** On a step with a Next button, the page takes no input (except a `form` step,
  whose targets stay usable because the user types in them): `blockPage` makes every
  other child of `<body>` inert (no click, focus or key) and a transparent layer above the
  dialogs stops the pointer. Only the card works, and the element that `nextWhen` waits for. A step
  that the user finishes with a click keeps its targets usable
  and dims the rest, as before. The tour renders at the end of `<body>` (`portalToBody`).
- **Steady spotlight.** `measure` takes the layout box (`offsetWidth`/`offsetHeight` around the
  box centre), so a hover or press `scale` does not move the ring, the connector or the card.
- **Motion.** Between two steps the spotlight glides from the old box to the new one
  (`MOVE_MS`, ease-out), and keeps the old box up to `HOLD_MS` while the next page loads. The
  card and the offer come with `enter` and go with `exit`. Scroll and resize follow at once. All of
  it is instant under `prefers-reduced-motion`.
- **Lost.** The clock counts idle time only: not while the query client fetches or a mutation
  runs, and at most `LOST_LIMIT_MS` in all, so a slow page does not rewind a tour. On the page of
  the step, a step with a `fallback` goes back to it (a dialog the user closed). Otherwise the
  card waits in a corner, without dim nor blocking and without Next. On another page it says "This
  step is on another page" with a "Go back to it" button that opens `step.page(subject)`. On the
  page of the step, it says that the page does not show what the step needs, except to a person
  who does not hold `action.permission`: the text on the permission is the only one. A page change
  restarts the clock. The tour never jumps forward on its own: a step skipped by hand would lose
  what the next ones need (the runner, the project, the pipeline).
- **Runner offline.** `needsRunner` steps (run the pipeline, wait for the job) watch
  `runnerQueries.byWorkspace`: the runner that the tour created (`subject.agentId`, from the
  create-agent mutation) or else any runner. While it is offline the card says so and offers to
  open it; the notice goes away by itself when the runner is back.
- **Hint.** `step.hint` shows only when `when` still holds `afterMs` after the step began, and
  hides again when it stops holding (the wait step: the job is still pending after 5 s).

## Rules that bite here

- The tour never navigates by itself: after "Create project" it points at the new project's card
  and waits for its page. Only a request of the user opens a page: a start from a menu (the
  first step's `page`), Previous (the page of the step before) and "Go back to it". Previous
  clears the hold and closes an open dialog first (Escape). Every link goes to `SCYLLA_DOCS_URL`.

- The dim is at `z-40`, under the page's dialogs (`z-50`). The blocker is at `z-[195]`, and the
  rings, the connectors and the cards are at `z-[200]`. A target inside a dialog stays usable, and
  the card stays on top.
- `holdPointer` stops `pointerdown` on the dim and the cards: without it, a click on the card
  closes the dialog the step points at (bits-ui sees a click outside).
- A tour shows only if the user holds its `permissions`. The automatic welcome needs
  `CREATE_RUNNER` and `CREATE_PROJECT`. A tour in progress keeps
  showing while the permissions reload.
- Every string goes in `onboarding.messages.ts`. `Start`, `Skip`, `Next`, `Previous`, `Finish`,
  `Done`, `Run` and `Runner` carry the `onboarding` context to stay apart from the same words
  elsewhere.

## Before done

`pnpm typecheck && pnpm test && pnpm lint && pnpm depcruise && pnpm depcruise:cycles && pnpm i18n:collisions`
— all clean. New strings: `pnpm extract && pnpm compile`.
