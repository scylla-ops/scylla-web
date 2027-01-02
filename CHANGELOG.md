# Changelog

All notable changes to Scylla Web are in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project
follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Before 1.0.0, a minor version
(0.8.0) can change what an extension imports, the API or the data in a way that is not
compatible. A patch version (0.7.1, 0.7.2) adds features and fixes that stay compatible.
An entry marked **Breaking** changes what a host repo or an extension imports
(`@scylla/ui/*`, `@scylla/core-sdk`, `@scylla/base-sdk`).

## [Unreleased]

### Added

- An admin of the workspace changes the jobs at once of a runner on its page, in the tab "Settings",
  with no restart. The card tells if the number comes from the machine, and "Go back to N" gives the
  number of the machine again. It needs a server of `scylla-ce` 0.9.0. With an older server, the card
  shows the number of the machine, with no button.
- The page of a job shows the files that its nodes keep, above the log: the size, the last day, the
  paths with no file, and a button that downloads the zip. When there is no zip, the page tells why.
  A waiting job names the runners that are too old to send files. It needs a server of `scylla-ce`
  0.9.0 that keeps files.
- The page of a file pipeline shows the files that a node keeps.
- The pipeline editor adds, changes and removes the files that a node keeps, in the panel of the node.
  A path that leaves the folder of the job shows why, and the save waits for the correction.
- `@scylla/ui`: an input item of a `ScyllaForm` takes `inputmode`.

### Changed

- The pages of the runners and the dashboard show the jobs at once that the server applies, and not
  the number of the machine.
- After a change to a lower number, the card "Now" of a runner shows each job above the limit and
  tells when the runner takes its next job.
- The command that updates a runner in Docker keeps the jobs at once of the machine.

### Fixed

- In a form, after Enter in a field and a call that fails, the focus goes back to this field. Before,
  the keyboard had no place and the next typed characters were lost.
- On a narrow phone (320 px), the slots of the card "Now" of a runner stay in the card.
- The pipeline editor keeps the container image of each node. Before, a save in the editor removed
  it, and the node then ran on the runner and not in its container. The full document in the tab
  "Scripting" shows the image in the key `image`. An empty argument of a command also stays when
  another field of the node changes.
- A save in the pipeline editor keeps the files that a node declares. The full document in the tab
  "Scripting" shows them in the key `artifacts`.
- After a change of a node in the tab "Scripting", the panel of this node in the tab "Blueprint" shows
  the new values. Before, the next edit in the panel put the old values back.

## [0.8.7] - 2026-12-26

The release notes of the app present 0.8.7. This web app works with a server of `scylla-ce` 0.8.7
to 0.8.0.

### Changed

- The release notes of the app have an entry for 0.8.7.

## [0.8.6] - 2026-12-25

After a refused sign-in, the page says what to do next, and a notice asks to connect a GitHub
account again. This web app works with a server of `scylla-ce` 0.8.6 to 0.8.0.

### Added

- After a refused sign-in, the page says what to do next under "Sign in", and "Send me a new link"
  sends a new confirmation link. After a sign-in with a username, the button first asks for the
  email address.
- The text scope `login.texts` has two more texts: `refused` and `newAccount`.
- A notice asks the owners and the admins of a workspace to connect a GitHub account again when
  Scylla could not confirm who has access to some linked repositories. It gives the day, and opens
  "Integrations". It needs a server of `scylla-ce` 0.8.6.

### Changed

- A refused sign-in shows its message in the page, under "Sign in". The title, the fields and
  "Sign in" keep their place when it opens.
- `@scylla/ui`: a `ScyllaForm` of one field no longer says "All fields are required." above it, for
  example on the page "Forgot password?" or in the dialog that renames a dashboard. A screen reader
  still announces the field as required.
- The notices of a Git connection write their day in the language of the interface, for example
  "January 8, 2027".

## [0.8.5] - 2026-12-25

The sign-in page opens with the email address that a person just confirmed or sent. This web app
works with a server of `scylla-ce` 0.8.5, 0.8.4, 0.8.3, 0.8.2, 0.8.1 or 0.8.0.

### Added

- After the confirmation of an account, the sign-in page opens with your email address already in its
  field, and the cursor in the password field. The same occurs after a password reset, a sign-up, a
  request of a reset link or of a new confirmation link. "Not you?" empties the form. The address
  stays in the memory of the tab: it is not in the URL and the browser does not keep it. With a
  server of `scylla-ce` 0.8.4 or older, the field is empty after a confirmation or a password reset,
  as before.
- `@scylla/ui`: `labelEnd` on an item of `ScyllaForm`, a part at the end of the row of its label, and
  the id of an item in `autofocus`, the field that takes the focus when the form opens.
- The cookie page can list a cookie that a person accepts on another site, with the name of that
  site. The app then asks nothing for it. An extension gives such a tracker `consentGivenOn` in place
  of `consent`.

## [0.8.4] - 2026-12-25

The screens of a GitHub connection say which repositories show. This web app works with a server of
`scylla-ce` 0.8.4, 0.8.3, 0.8.2, 0.8.1 or 0.8.0.

### Changed

- "Choose a GitHub account" and the list of the repositories of a GitHub connection say which
  repositories show: those that the person who connected the account can access on GitHub.
- When Scylla can't see the GitHub repository of a project any more, the repository page tells how to
  repair the link, and opens Integrations to connect the account again.

## [0.8.3] - 2026-12-25

The forms guide you to the end, the dashboard shows whole at each size, and Scylla is easy to use on
a phone. This web app works with a server of `scylla-ce` 0.8.3, 0.8.2, 0.8.1 or 0.8.0.

Two changes are **breaking** for the authors of an extension: `DataTable` and
`ConfirmOperationAlertDialog` of `@scylla/ui`. They are in **Changed**.

### Added

- `@scylla/ui`: `keepHeight` in `@scylla/ui/layout`, which keeps a list at its height while a
  search makes it shorter. `TABLE_NAME_COLUMN_CLASS` and `TABLE_TEXT_COLUMN_CLASS` in
  `@scylla/ui/primitives`, the columns of a `Table` that give their room to the others.
- `@scylla/ui`: `Button` takes `pending`: it looks disabled, does nothing on a click or a submit,
  and keeps the focus. `keepFocusInPage`, which the core installs, gives the focus to a near place
  when the focused control goes away; `data-focus-home` marks the control to prefer.
- In the workspace selector, the keyboard reaches the actions of a workspace: the right arrow on a
  row goes to Members, Edit and Delete. They always show on a touch screen.
- `@scylla/ui`: `PageFrame` (the width and the space of a page), `PageHeader` with `PageAction`,
  and `FormActions` (the buttons at the end of a form page).
- `@scylla/ui`: `SubmitButton`, `createFieldErrors`, `focusFirstInvalid` and `formMessages` for a
  form that is not a `ScyllaForm`. `ignoreSecondClick`, which the core installs, stops the second
  click of a double click behind a dialog that closes.
- In the sidebar and in the sheet of a phone, the rows of Members, Roles, Runners, Apps, Pipelines
  and Secrets have a "+" that opens the form of a new item, also when the page is already open.
- Each list ends with a row that adds an item: pipelines, triggers, secrets, runners, apps, members,
  roles, users, tokens, credentials and open invitations. It goes away in a search, a filter or a
  selection. The library ends with a tile that leads to the marketplace.
- An administrator creates a workspace from "Workspaces" of the administration, and stays on the
  page.
- The menu of a project card starts with "New pipeline".
- The search bar adds a user, a personal token, a group of projects and a dashboard, and connects
  GitHub. "invite" and "email" find "Add members".
- `@scylla/ui`: `AddRow`, the add action at the end of a list.
- `@scylla/core-sdk`: `NavLink.action`, the "+" at the end of a sidebar row.
- `@scylla/ui`: `fadeIn`, the motion of a part that covers another one or fills a fixed box.
  `WidgetHeaderLine`, a header where a part with no room goes away whole. `MENU_COLLISION_PADDING`
  in `@scylla/ui/primitives`, the room between a menu and the edges of the window.
- The log of a job that does not load has "Try again". When the live log stops, a link under it
  reads the log again: the lines stay on the screen.
- A cut name shows whole in a short text when you point at it, reach it with the keyboard or tap
  it. It replaces the slow text of the browser, which a keyboard and a phone could not open.
- `@scylla/ui`: the attribute `data-hint` gives an element a short text, and `HintHost` shows it: with
  the pointer, the keyboard focus or a tap.
- `@scylla/base-sdk`: `formatDuration` and `getRelativeTime`.
- `@scylla/core-sdk`: `isOffline` for a query, and the `meta` keys `toastsLoadError` and
  `showsOwnError`, which say where the error of a query shows.
- `@scylla/core-sdk`: `Crumb.locked`, a crumb that is a text because the user cannot open its page,
  and `leaveDocument`, a full load that asks first when the page has unsaved work.
- `@scylla/ui`: `errors` of `FormDialog` (a refusal of the server under its field), `onChanged` of
  `ScyllaForm`, `unreachable` of `WidgetState`, and `toastPlaceStore`.
- The sign-up page has the buttons of the identity providers, such as GitHub, as the sign-in page.
- A link of a public site can name its button: `?from=home-hero` on `/sign-up`, `/login` or `/`. The
  server keeps this name with the new account. It stays in the address of the page only: no cookie
  and no storage. Without it, or with a wrong name, the sign-up is the same as before.
- `@scylla/base-sdk`: `signUpSourceOf` and `withSignUpSource`, and `source` of `providerStartUrl`.

### Changed

- The main button of a form is always active. On a click, each field that is missing or wrong says
  so, and the focus goes to the first one. The button was off with no reason.
- Save with nothing changed says "No changes to save.", and sends nothing.
- All the pages have the same header: the title, then the actions, with the main action at the end
  of its line, on a phone too. The header stays while the page loads and when it does not load.
- The pages of settings, of one entity and of a form have one width, 896 px, in the middle. The
  lists use the full width.
- In the long forms (a trigger, a role, a project, a runner), the main action is at the end, in a
  row that stays at the bottom of the view, on a phone too. A field with the focus stays above it.
  "Delete" of a role is in its menu.
- The library and the marketplace have their search under the title.
- Each column of a table is at the left, with its title: the dates of the jobs and the triggers were
  in the middle. The table of the roles has the header of the other tables.
- `@scylla/ui`, **Breaking**: `DataTable` has no `alignColumnsCenter` and no `alignRowsCenter`. A
  column is at the left; `meta.align: 'right'` puts a figure at the right.
- An empty list says who can add an item to a person who cannot: "Ask an admin of Acme."
- A long title shows whole, on more than one line.
- The badges have one shape and one look, on each page: a status, a role, a version, a count.
- The text of a status is easier to read: it is dark on a light fill, and the color stays in the
  icon, the dot or the arrow. It had too little contrast in the light theme.
- The labels of the sections, the menus and the details are in normal letters, not in capitals.
- The texts have one scale of sizes. Most of the small texts of 9 to 11 px are 12 px now, for
  example in the pipeline editor, the dashboard and the guided tours. The nodes of a graph do not
  change.
- `@scylla/ui`: `Badge` takes `variant="tint"` with a `tone`, and the sizes `sm`, `md` and `count`.
  The theme has `text-2xs`, and `text-3xl` is 32 px.
- The projects that "Show more" adds fade in, in a section and in a search, and the button folds
  after the last ones. The guided tour, the role list of a new app and the other parts that open use
  the same short motions as the rest of the app.
- The messages, the errors and the confirmations have a more natural text, in English and in
  French: they say what happened and what you can do next.
- Each confirmation names the item, "Delete the secret “TOKEN”?", and its button says what it does.
- `@scylla/ui`, **Breaking**: `ConfirmOperationAlertDialog` needs a `title` and a `continueLabel`.
- The durations and the ages have one form on each page: "2 min 5 s", "3 h ago".
- A small widget of the dashboard shows fewer things, for example one figure less or a shorter
  text, so that nothing is cut.
- The members, the roles, the apps, the runners, the tokens and the keys show as cards when the page
  is narrow, on a tablet too: the tables scrolled to the side, and cut the names and the roles.
- The cards of the projects, the library, the marketplace and the extensions take their columns from
  the width of the page. The badges are under the name, which has the whole line.
- On a phone, the triggers have one line of figures in the place of three cards, and the filters of
  the jobs are in two columns.
- The filters and the tabs with no room scroll on one line, with a fade on the side with more.
- The dates of the triggers, the invitations and the account have no seconds.
- `@scylla/ui`: `CARD_GRID_CLASS`, the grid of cards that reads its own width.
- `@scylla/ui`: a `ScyllaDialog` closes with Escape or a click outside only while nothing is typed
  in it. The close button and "Cancel" always close it.
- The permissions of a role and the access of a member fit the page, and are a list on a phone.
- A new account starts with the welcome, and no longer with the news of the last version.
- A duration under one minute shows its seconds.

### Fixed

- A widget of the dashboard shows whole at each size: the hours of its chart, the median, the counts
  on one line. "+3 more" leads to the rows that have no room, and the focus rings are not cut.
- With no network, a page and a widget show a neutral icon and say so, not the red one of an error.
- A failure that no page showed is told again when it comes back.
- "New dashboard" waits for the dashboards: a click before they loaded could do nothing.
- After a delete of several items, the list is read again, also when some are refused.
- An option of a filter with nothing in it has a label with enough contrast.
- The settings, the mail, the Git providers and the legal texts of the administration say what did
  not load.
- An empty password says "Fill in this field.", not that it has only spaces.
- With reduced motion on the computer, nothing turns, jumps or slides any more: the spinners, the
  role lists of a new app and of a new key, "Install by hand", and the screen after the sign-in.
- The top bar and the sidebar show the name of a project as soon as it opens from a list. They
  showed "Project" until the project loaded.
- The shadow of a menu, a list or a popover is whole at the bottom of the window.
- In the sidebar, the "New" mark becomes a dot when the name of the page needs the room.
- Another workspace, chosen or created while a dashboard or a pipeline has changes that are not
  saved, asks before it leaves the page. The changes went away with no question. "Stay" keeps the
  page and the workspace. "Accept" on an invitation of the notifications asks too, before it
  accepts.
- A branch, a tag or a value of a condition typed in a trigger with no Enter is no longer lost on
  "Create": a push trigger then started on each branch. The same for a tag of a fragment and a label
  of a runner or of a pipeline. A text that the field refuses stops the submit and says why.
- Page of an app: "Revoke" and "Remove" show to a person who can use them, the creator of the app
  included, and to no other person.
- A star that a person cannot give in the marketplace says why. It no longer blinks during its call.
- The guided tour no longer sends a person who cannot start a runner to its page: it says who can.
- A double click on the main button of a form sends one request.
- While one card of the legal settings saves, "Save" of the other cards is off: a click did nothing.
- "Add members" with an email no longer says that the role is wrong while the roles load.
- A double click on "Cancel" no longer opens the row or the menu that is behind the dialog.
- A new dashboard opens in edit mode, with the panel to add widgets.
- After a change of role, a short failure of the network no longer takes the permissions of the
  person off the page: they stay, a message says it, and the app reads them again by itself. After a
  change of workspace, a page no longer says "You don't have the permission" while the permissions
  load.
- During the delete of several rows, "Delete" stays off also when you leave the page and come back.
- A space around the link of a legal document is not a change: Save sends nothing.
- "No runner is connected" shows in the header of the jobs, and no longer moves the table. It has a
  link to set up a runner, or to see the runners.
- A click on the edge of the open rail closes it, over its full height.
- The projects show the form of their sections while they load, and the health filter does not move
  when its counts come.
- In French, the administration of the instance has the short title "Administration".
- The pages of an app, a runner, a job, a user, the access of a member, a legal text and the
  settings of the instance and of a workspace stay on the screen when a refresh fails. So do the
  open sessions of an account.
- When the figures of a runner do not load, its page says so and has a "Try again" button. Its
  cards did not show, its Activity tab said "0 jobs", and the list of runners said "No job".
- When the permissions do not load, the page of a role and the access of a member show the error in
  the place of the table. They said "0 of 0". The editor of a role keeps the permissions that the
  role has, and Save waits for them.
- The lists to choose from say that they load, or that they did not load, with a "Try again"
  button: the projects for an app, a token or a runner, the roles and the projects of "Add
  members", the library in the pipeline editor, and the pipelines and triggers of "Quick actions".
  They were empty, or said that there was none.
- The field Group of a project says when the groups load or did not load. Each opening of the list
  tries again.
- On the page of the projects, a good "Try again" also gives the counts of the header.
- On the page of an app, a role that you give or take back shows its new state, also when the roles
  do not refresh.
- When the library does not load, the marketplace keeps its packages, and its tabs of the workspace
  show the error. They said that no package was added or published.
- "Try again" in a form no longer sends the form. In "Save to library", it saved the fragment.
- When a widget of the dashboard does not refresh, it keeps its last data. The error took its
  place. It does not say that all is clear, or that nothing runs, from old data.
- The open sessions, the roles to copy, the last 14 days of a runner, a workspace of another user
  and the library in "Save to library" say that they did not load, with a "Try again" button. They
  were empty, or loaded with no end.
- In "Add an app", a workspace with no project says so. The list was an empty box.
- A long name no longer pushes the actions of a row out of the lists of members, runners and apps.
  The lists fit a window of 1024 px with the sidebar open. There, the list of apps does not show
  the last use, and the list of runners does not show the jobs: they are on the page of the app or
  the runner.
- The text under the lists of users, members and workspaces stays still while the list loads and
  when a search makes it shorter.
- The keyboard focus shows as one solid ring on each button, link and part of a graph. It was pale
  or absent on many of them, and invisible on the open section of the rail.
- The focus of the keyboard no longer goes back to the top of the page after "Try again", "Show 10
  more", a delete or a confirmation that closes.
- "Next page" and "Previous page" say that they are off on the last and the first page, and keep the
  focus.
- The scroll bars, the date fields and the frame of the browser on a phone follow the theme.
- The actions of "Add members", the cross of a dialog and the checkboxes are easier to click: 24 px
  at least.
- A command of the search bar that opens a form, or the "+" of the sidebar, asks before it replaces
  a draft with changes on the same page: a layout of a dashboard, a new pipeline. The draft went
  away with no question. "Back" leaves the page at once after several presses on a "+".
- "Save labels" of a pipeline stays on: with no change, it closes the panel.
- "New group" of the search bar works after a search in the list of projects.
- When the search bar cannot read a list, it says so in its window only, with no other message.
- On a phone, a row of tabs or of segments that is too wide scrolls in itself, with a fade on the
  side that has more. The table of the permissions of a role keeps the name of the row in view.
- On a phone, the members of a workspace and of a project show as cards, with their roles and their
  menu in view. They were tables wider than the screen.
- On a phone, the bar of a selection no longer covers the pages of a list: it is one line above
  them.
- On a phone, the messages show at the top, so they no longer cover the button that you use.
- On a phone, the list of suggestions of a field has the width of the field, and no text field makes
  the browser zoom in.
- On a phone, the menu selects one link: the page that you see. It selected the section and the
  page.
- On a phone, the path of a page has more room, and "Copy link" is in its menu.
- On a phone, a widget of the dashboard gives the room of its header to its title. A title that is
  still too long ends with "…", and shows whole when you point at it or give it the focus. The
  content of each widget stays inside its card. The table of the pipelines keeps the name and the
  success rate.
- The widgets of the dashboard no longer cut a part of their header to a text with no sense, like
  "14 d…": the title is first, and a part that has no room goes away. In a small widget, a failed
  delivery, a problem of a schedule and an offline runner show with an icon or a word, not only with
  a color. A list shows whole rows only, and the legend of "Success rate" shows whole words.
- "Quick actions" of the dashboard shows whole labels: a small widget shows fewer actions.
- In French, the panel that edits a dashboard shows "Enregistrer" on its main button.
- A long count of holders of a role no longer goes over the arrow of its row.
- On a phone, the search and the filters of the projects fit on two lines.
- The long name of a pipeline that is cut in the card of its project shows whole when the pointer or
  the keyboard is on its row.
- A name of one long word no longer pushes a page to the side, on a phone or in a narrow window. The
  page of a role of the server, and the users of the administration, did it too.
- On a phone, a tour of the help shows its whole text: its button is under it when there is no room.
- A choice that is too long for its field ends with "…". It was cut in the middle of a letter.
- A screen reader hears one loading on the roles of a workspace. It heard one for each section.
- In the workspace selector, Escape in "Edit workspace" closes the dialog only, and the focus goes
  back to the selector.
- An error that a page already shows does not show a second time in a message.
- With no network, a page says "You're offline", and loads as soon as the network is back. It
  loaded with no end, or offered a retry that could not work.
- A delete shows one message: "Trigger deleted", or "2 items deleted" for a selection. It showed one
  for each item. Cancel and Delete of a job say that they are done.
- A refused answer to an invitation says why, and keeps the draft of the page.
- The status of a job has the same color on each page and in each widget.
- With reduced motion, the parts that change size or place do not move.
- The sign-up from an invitation signs in and opens the workspace of the invitation.
- "Sign out" asks first when a dashboard or a pipeline has changes that are not saved. So do the
  pages of a new project, a new trigger, a new runner and a role.
- A name that exists already shows under its field, and the dialog stays with what you typed.
- A page that does not load says one time what did not load, and the true reason. The page of a
  pipeline that you cannot open does so too.
- One service that does not answer no longer reloads the page every few seconds.
- A delete of several pipelines shows one message, also when the server refuses one of them.
- A person who cannot publish to the marketplace no longer sees "Publish", and the name of a
  pipeline that this person cannot open is not a link.
- One Escape closes a menu whose button shows a short text.
- The keyboard focus goes to the next useful control after "Select all", after a delete of all the
  rows, after a cancelled new group and in each step of a tour.
- With reduced motion, the selected background of a choice does not slide.
- A message no longer covers the card of a guided tour.
- A long name in the table of the users is cut with "…" in its card, and does not cross its edge.
- The role of a member shows whole in the list of the members.
- The count 0 of a filter is easy to read.
- The profile of an account with no username can be saved.
- A bad invitation link has a "Sign in" button.
- "Rename" of a dashboard keeps its dialog and the name that you typed when the server refuses.
- "Cancel" in the question "Replace the value" of a secret goes back to the value that you typed.
- "Try again" on the page of the runners reads their figures too, not only the list.
- A step with no script or no command is named before the save, in your language. The message of the
  server was in English.
- "Incorrect credentials" goes away at the next try. It stayed on the screen after the sign-in.
- "Project created" has "Open the project": the new project was often under "Show more".

## [0.8.2] - 2026-12-23

A right click on a row opens a menu of its actions, each list shows its actions in the same way, a
scheduled trigger keeps its hour, and a page that does not load says so and offers to try again.
This web app works with a server of `scylla-ce` 0.8.2, 0.8.1 or 0.8.0.

### Added

- `@scylla/ui`: `RowActions`, the actions of a row of a list: one main action, then a menu with
  the others. A column of `DataTable` with `meta.srOnlyHeader` shows no header text and keeps it
  for the screen readers.
- `@scylla/ui`: `createDialogTarget` in `@scylla/ui/state`, the item that a dialog is about: the
  dialog keeps its texts while it closes. `IconButton` takes a `label`, a longer name for the
  screen readers under the same tooltip.
- A right click on a row opens a menu of its actions: the pipelines, the jobs, the triggers,
  the secrets, the members of a workspace, the apps, the runners and the projects. Shift+F10 and
  the Menu key open it for the row that has the focus. A field, a link and a selected text keep
  the menu of the browser. A click outside only closes the menu. `@scylla/ui` exports
  `ContextMenu`: give it the groups of items, and put it in the row.
- `@scylla/ui`: `ListSkeleton` takes `cardsBelow`, the width below which the list shows cards.
  `cardLayoutWidthOf` and `CARD_LAYOUT_WIDTH_PX` give that width for the columns of a `DataTable`.
  In the card form, `rowClass` gives the height of the real card, with steps for a wider box.

### Changed

- The search fields of the dialogs, the menu of the workspaces, the sidebars and the icon picker
  are the same field: 32 px high, with a search icon and a clear button. Escape empties the
  field, and the dialog or the menu stays open; the next Escape closes it.
- In a search field with no key `/`, the placeholder takes the room of the clear button while
  the field is empty. The placeholders of the icon picker and the Marketplace, and in French
  those of the workspaces, Projects, the Library and the dashboard, are shorter: each one shows
  whole in its field.
- Each list has rows of the same height, 56 px: jobs, triggers, secrets, members, runners, apps,
  keys, credentials, tokens, users, workspaces, roles and integrations. A row grows only when its
  data needs more lines, for example several roles. The pipelines keep their rows of 80 px, for
  the chart of the last runs. The rows of a list that loads have the height of the real ones.
- In the lists of roles and of connections, the second line of a name stays on one line. Its
  tooltip shows the whole text.
- In the list of the Git connections, the events are under the repositories, and the Events column
  is gone. The events of a connection that polls are shorter: "Every 5 min". The tooltip holds the
  whole sentence.
- In the list of pipelines, each row shows Run, then a menu with the other actions: Edit (View for
  a file pipeline), Duplicate, View jobs and Triggers. The actions are the same at each width and
  on a phone, and the history has more room. The guided tour of the triggers points at this menu.
- The lists of jobs, triggers, secrets, users and Git connections show their actions like the list
  of pipelines: one main action, then a menu with the others. The main action is View for a job,
  Fire now for a trigger and Edit for a secret; Delete is always the last item of the menu. The
  actions have the same place on each row, and they are the same at each width and on a phone.
- The lists of members, runners, apps, credentials, keys and personal tokens, and the triggers in
  the panel of a pipeline, show their actions in the same menu, at the same place on each row. Each
  item of the menu of a member has an icon. In the members of a project, each row has one button.
- On a phone, the card of a runner has the menu of its row in the table: open it, copy its ID, get
  a join code, disable or delete it. Its status, "Update needed" and "Incompatible" show under
  its name, which has the whole top line.
- "Copy ID" has the same icon in each menu: the `#` sign. The menus of an app and of a runner had
  the icon of Duplicate.
- In the open invitations, Send again is an icon button, and Revoke is in the menu of the row.
  Scylla asks for a confirmation before it revokes an invitation.
- The columns of the lists have new widths. The status of a job, the ID of a secret and the
  history of a pipeline have more room; the ID of a job, and in a narrow window the name
  of a trigger and its address, have less.
- In the list of jobs, the duration is under the time of the creation, and the Duration column is
  gone. The long statuses, for example "Waiting for approval", show whole in its place.
- A list whose columns do not fit in the window shows cards, as on a phone, and does not scroll to
  the side: for example the jobs of a repository in a window narrower than 1136 px.
- In the list of triggers, the second line of the status is a relative time ("2 hr. ago", "in
  3 hr."), or "disabled". The tooltip holds the whole date, or what a disabled webhook answers.
- **Breaking:** `createFeatureSelection` of `@scylla/ui/state` needs an effect: call it during the
  initialisation of a component, or in an `$effect.root`. It empties its key when it is created, so
  a second call with the same key takes the selection from the first one. Its getter gives only the
  rows on the screen. `onDeleteSelection` of `FeatureHeader` can return a `BulkDeleteResult`, the
  counts of its message; with no result, each selected item counts as deleted.

### Fixed

- A save of a scheduled trigger keeps its hour when you do not change the schedule. Each such
  save moved the hour by the offset between the time zone of the browser and UTC: the form sent
  the stored UTC hour through the conversion to UTC again. The form of a new trigger also keeps
  the hour that you chose when you select another type, then Schedule again. A trigger whose
  hour already moved is not repaired: set its hour again.
- A confirmation or a dialog that names a long address or a long name shows whole. A word with no
  space pushed the title, the text and the buttons out of the dialog, on a phone from 30
  characters.
- In the lists of members, invitations, runners, apps, credentials and personal tokens, a
  confirmation keeps the name of its item while it closes. It showed "Delete ?" for a moment.
- In the panel of the triggers of a pipeline, the buttons "Add trigger" and "All triggers" show
  whole, with their focus ring. In French, or in a window of 1024 px, the panel cut them.
- In the guided tour, the step that runs a pipeline tells a person who may not run it that the
  permission is missing. It named a menu that did not hold Run. The step that opens the triggers of
  a pipeline tells it too to a person who may not manage them.
- In the lists of roles, the focus ring of the "+N" button of the permissions shows whole. On a
  phone, its edges were cut when no permission fits before the button.
- In the lists of roles, the card of the "+N" button stays whole in the window. A list of
  permissions that is too long for it ends with a fade; the title and the last line always show.
- On the page of the projects, the focus ring of the chips of a folded section shows whole.
- On a phone and a tablet, the shadow of the cards of the jobs and the pipelines shows whole.
- The shadow of a menu that opens near the bottom of the window shows whole. The menu could end 2 px
  from the edge; it keeps 20 px there, and 8 px on the other sides.
- On a phone, a submenu shows whole in the window, for example "Move to group" of a project: it
  opens under its item. The window cut the names of the groups.
- On a phone, the card of a job shows its whole status and its whole reason on the top line. The
  ID of the job is in the bottom line, with the creation and the duration.
- In the list of jobs, a status that is too long for its place, when the Source column shows,
  ends with an ellipsis, and its tooltip holds the whole text.
- In a window of 1024 px, the lists of triggers and of Git connections no longer scroll to the
  side: the actions of a connection are in view.
- In French, the status « Jamais déclenché » of a trigger and the header « Dernière activité » of
  the workspaces of the administration show whole, and so does the ID of a secret.
- In French, the header of the last sign-in in the list of users is « Connexion »: the old one was
  cut in a window of 1024 px.
- A long name of a trigger, or of a workspace in the administration, shows whole in a tooltip.
- On a phone, a long name of a runner, an app, a credential, a key or a token shows whole in a
  tooltip. So does the address of an open invitation.
- The column of the actions has a name for the screen readers in the lists of members, roles,
  credentials and keys.
- In French, two texts about the files of pipelines name the status « Fichier de pipeline
  invalide », as the list of jobs does, and not "Invalid pipeline file".
- A secret, a job or a trigger that you delete from its row does not stay selected. The header
  offered to delete it again.
- In the list of jobs, the Source column shows on each page when a job of the list has a commit. It
  came and went when the page changed.
- In the list of jobs, a timeline with many node statuses shows each one, in a narrow window too.
  A count that does not fit in its part of the timeline is only in the tooltip.
- More dialogs keep the name of their item while they close: the roles of a member, of an app and
  of a user, the edit of a secret and the replace of its value, the delete of a job, and the
  disconnect of a Git connection. The compare, publish and pipeline dialogs of a fragment, and the
  add dialog of a package, keep their content. The edit of a workspace and "Save to library" now
  close with an animation, and so does the panel of a dashboard widget after Remove.
- A screen reader hears the item in the main action of a row: "Run deploy", "Fire nightly now",
  "Edit secret API_KEY", and in the actions of a workspace: "Members of Acme". The tooltips do not
  change.
- A long name with no space stays inside more dialogs: the roles and the removal of a member, an
  address in "Add members", the delete of an app or of a role, the save and the publication of a
  fragment, and "Add to library" of a package.
- On a phone, the list of the branches in the Run dialog has the width of its field. It went out of
  the window, and the page moved to the side.
- A dialog keeps one size from the moment it opens, while its content loads and after: the roles of
  a member and of a user of the instance, "Add members", the delete of a role that people hold, the
  replace of the value of a secret, "Use the repository files?", "Link a repository", the token of
  GitLab and the choice of a pipeline for a fragment. The confirmations keep the room of their
  list, so some are taller, and a long list scrolls inside, also with the keyboard.
- The search bar (Ctrl K) keeps one height while you type, with many results, with few and with
  none.
- The delete of a role shows up to four of the people who hold it, then how many more there are.
- When the roles of a member or of a user of the instance, the pipelines for a fragment, or the
  connections and the repositories of "Link a repository" do not load, the dialog says so and has a
  "Try again" button. It said that there was none, or it left the list empty. The page of a new
  project linked to GitHub does the same for its connections and its repositories.
- In "Add members", the text "What they get" names the role that you chose on a project and counts
  its permissions. For "Project admin", it named "Workspace admin" and counted its permissions.
  "See all permissions" lists only the roles that you chose. A role on a project that you can give
  no longer keeps the button off when you cannot give the role of the workspace with that name.
- The delete of a role shows only "The role is deleted." It also showed two times that you do not
  have the permission, because the page read the deleted role again.
- A double click on the confirm button deletes a role one time, and so does the Enter key when you
  hold it. The dialog stays open until the list takes its place. "Create role" and "Save" of a
  role, and the delete of a workspace, are also sent one time.
- Where a list shows cards, on a phone or in a narrow window, it shows cards while it loads too,
  with the size and the place of the usual real card: pipelines, jobs, triggers, secrets, Git
  connections, users, workspaces, apps and runners. They were smaller, and each card grew. A card
  with more text than usual is still higher than its place.
- On a phone, the card of an app keeps its height while its credentials load, and they fade in.
  Each card grew by 40 px when they arrived.
- The lists of triggers, workspaces, apps and runners fade in when they load, as the other lists
  do. So do the empty lists of triggers and of workspaces.
- The banner that says that no runner is connected opens and closes with a motion above the list
  of jobs. It came and went in one step.
- When the secrets, the members of a workspace or the members of a project do not load, the page
  says so and has a "Try again" button. It said that there was none, and offered to add the first.
- A list stays on the screen when a refresh of it fails. The error took its place, also after one
  poll that failed. This is true for each list page, for the notifications and for the failed runs.
- The same error in three cards: the roles of an app said "No role", the jobs of a runner stayed on
  their loading state, and the ways to sign in of your account said that you have no password.
- The same for the recent jobs and the access on the page of a runner, which stayed on their loading
  state. The credentials of an app keep the ones that loaded, and the card names the missing ones:
  it showed fewer credentials than the app has, or said that there was none.
- When the ways to sign in of your account do not load, the password section, the change of the
  email and the delete of the account say so and have a "Try again" button. They asked for a
  password, also from an account that has none.
- When "Show 10 more" fails on the jobs of a runner, the jobs stay, with the error under them. The
  jobs that it adds open with a motion: the list grew by 10 rows in one step.
- While the jobs of a runner load, and when they do not load, its page no longer says "No run yet"
  or that it waits for a job. The Activity card of an app does the same for its credentials.
- When the members do not load, "Add members" suggests nobody and says why. It suggested people who
  can be members, or said that nobody was left.
- A card changes its height with a motion when its error comes and when its list comes back.
- In the lists of members, runners and apps, a long name ends with an ellipsis when it is wider than
  the list, and its tooltip holds the whole name. Its focus ring shows whole: its ends were cut.
- A selection ends with its list: another project, pipeline or workspace, another page of the list.
  It stayed, and the red button of the next list deleted items that this list did not show. This is
  true for the secrets, pipelines, jobs, triggers and projects.
- A bulk action takes only the rows on the screen. A row that a filter, a search, a folded group of
  projects or a refresh takes away is no longer selected, also in the notifications. While you
  reorder the projects, no card looks selected, so "Clear" and "Delete" leave until the end.
- The confirmation of a bulk delete says how many items it deletes, and of which kind: "Delete 3
  secrets?". Its button says "Delete".
- After a bulk delete, the message counts only the items that were deleted, and says how many were
  not. It counted each selected item, also the ones that the server refused. A second bulk delete
  cannot start while one runs: it sent the same items again.
- When data do not load, a page no longer says a fact that it does not know. "All clear." on the
  dashboard and "No runner connected", after a run and above the jobs, need the data. The page of a
  role, a fragment, a package or a trigger says that it does not exist only when the server says
  so. In the other cases, it gives the reason and a "Try again" button.
- When the library does not load, the page of a package of the marketplace says so in its status
  card. "Add to library" and "Fork" stay in their place, off, until it loads. The page said that the
  package was not in the library, and offered to add it again.
- On a narrow screen, the page of a package of the marketplace gives room to the name of the
  package: it was cut after one letter. The page no longer moves down when the package loads.
- In the dialog of the roles of a member, a role that you give or take back shows its new state,
  also when the list of the members does not refresh. The old state came back. A role given to a
  person who is not in the list yet shows after the next refresh.
- In the legal settings of the instance, a refresh that fails keeps the page and the text that you
  type. The error took their place, and the text was lost.
- When a settings page, a legal page, an app, a runner or a list of tokens does not load, the error
  is in the language of the interface. It was a technical text, for example "Failed to fetch".

## [0.8.1] - 2026-12-22

The Docker commands of a new runner keep the key of the runner in its volume, each list has the
same search field, and the keyboard focus stays in view. This web app works with a server of
`scylla-ce` 0.8.1 or 0.8.0.

### Added

- `@scylla/ui`: `keepFocusInView`, the listener that brings a control whole into view when a
  navigation key gives it the focus. The core installs it for the whole app.
- `@scylla/ui`: `SearchField`, one search field for the lists and the layers: a search icon,
  the key `/` (with `shortcut`, it gives the field the focus from the page) and a clear button in
  one place at the right. Escape clears the text, and a dialog around the field stays open.
  `size="sm"` is 32 px at each width, for a dialog, a popover or a panel.

### Changed

- Each list has the same search field, first in its toolbar: Projects, Release notes, Runners,
  Members, Users, Roles, Workspaces, Library and Marketplace, and the jobs of a runner. The key
  `/` gives it the focus (not in the jobs of a runner). Escape and the clear button empty it, and
  the clear actions of an empty list put the focus back in it. On a phone the field is 44 px high.
- In Members and Users, a search with no match keeps the table and its header, and offers "Clear
  search" or "Clear filters", as the other lists do.
- The "What's new" dialog that opens by itself shows the version that it announces (0.8.0). The
  dialog that you open again from the user menu or the command bar shows the latest version.

### Fixed

- The Docker commands of a runner put the volume on the folder where the image keeps its key
  (`/var/lib/scylla-agent`). With the commands of 0.8.0, the key was not in the volume: the
  container of an update could not connect, and the runner went offline. A runner that you
  started with a command of 0.8.0 needs a new join code when you replace its container.
- With the keyboard, a control that a list, a table or a dialog cuts at its edge comes whole into
  view, with its focus ring: the kinds of "Add a widget" on a phone, the headers of a table that
  scrolls to the side, a row of a list of repositories, a card of the release notes, a pipeline of
  a project card, a notification. A click moves nothing.
- The field "People" of "Add members" shows its focus ring.
- In a short window, the last control of the pages "New project" and of the sidebar of the dashboard
  shows its whole focus ring, and the list of the versions of the release notes scrolls on its own.
- On a phone, the page of the projects and the page of the jobs of a pipeline do not scroll to the
  side.
- A click on "previous" or "next" under a list does not move the "Rows per page" picker and the
  buttons: the range and the page keep the width of their widest numbers, with tabular figures.
  On a phone, the bar stays on one line: the picker shows with no label.

## [0.8.0] - 2026-12-22

Agents are now runners, the shell shows the full path of each page, and the whole interface got
one pass: the pages that load, the empty and error states, the dialogs, the focus rings and the
contrast. This web app works with a server of `scylla-ce` 0.8.0.

### Added

- The page of a runner shows its program and its version, and the labels that the runner
  suggests: an admin adds one with one button. A runner of another program than `scylla-runner`
  gets its own update and uninstall texts. A job shows the lines of the hooks of its runner in a
  step "runner".
- The breadcrumb of the top bar shows the full path of the page: the icon of the section, the
  project, the page of the second sidebar and the levels below it (a pipeline, a job, a member, a
  role). Each level before the current page is a link. A path that is too long folds into a
  button "…" that opens a menu with the hidden levels. The instance administration shows the
  breadcrumb in its header.
- In a project, the second sidebar starts with a row "All projects" that goes back to the list.
- "Rows per page" under the list of the pipelines: Auto (the rows that fit in the window, the
  default), 10, 25, 50 or 100. The choice is kept for the person, and the page is in the URL.
- The release notes page and the What's new dialog show the notes of 0.8.0.
- `@scylla/ui`: a compact form of `EmptyState` and `ErrorState`, a retry action in `ErrorState`,
  a table form of `ListSkeleton`, an `empty` snippet in `DataTable`, the width scale `size`, the
  `busy` option and `screens` with `stable` in `ScyllaDialog`, a `note` in `DialogFooter`, a
  second action in the confirm dialog, a `Pagination` with no known total, `reserveCount` and
  `iconOnly` in `SegmentedControl`, `density="compact"` in `Table`, `startStepAtTop` for a dialog
  with steps, and `createRevealHold` in `@scylla/ui/state`.
- `@scylla/core-sdk`: `isRetrying(query)`, `shell.secondSidebarPanelCrumbs`,
  `NavSectionDefinition.icon` and `ShellContributions.trailEntityIcons`.

### Changed

- The app calls an agent a runner: the pages, the texts in English and in French, and the
  commands (`scylla-runner`, `ghcr.io/scylla-ops/scylla-runner`, `SCYLLA_RUNNER_*`). The pages
  move to `/runners`, and an old `/agents` URL redirects to its new URL with the same id and query.
- The desktop shell has no brand band. The logo is the first cell of the rail: the mark on the
  closed rail, the mark with the wordmark on the open rail. When the rail opens, its labels come
  in one after the other; with reduced motion, there is no transition.
- A page that loads has the shape of the page that comes: a table shows its frame, its header
  and its rows, and the page of an item shows its header and its cards in their place. The
  content comes in with one short motion.
- Each empty list shows the same empty state: an icon, a title, a text and, when the person may
  do it, the action that adds the first item. A search with no match keeps the table and offers
  "Clear filters".
- Each page, section and card that cannot load shows an error with "Try again". During the new
  try, the error stays in place with a busy button.
- The dialogs are one family. They take their width from one scale and use one footer. On a
  phone, a dialog is a card 16 px from each side, with its buttons stacked, the main action on
  top. A dialog with steps keeps one height, starts each step at the top, and keeps its buttons
  in place. A dialog stays open while its call runs, and a dialog that shows a token does not
  close on Escape or on a click outside.
- The segmented controls are 32 px high, as the search fields and the buttons beside them.
- **Breaking:** the `brand` contribution of `@scylla/core-sdk` gets no `collapsed` prop. `Crumb`
  has no `highlight` and no `detail`; it gets the optional `tooltip` and `replacesParent`.
  `@scylla/core` does not export `ShellBreadcrumbs`.

### Fixed

- The focus ring, the border and the shadow of a control show whole: a container no longer cuts
  them, also when the keyboard scrolls the control into view.
- The contrast of the buttons reaches the RGAA thresholds in the two themes, and the focus ring
  of a button is solid and set off from it (3:1 at least against the page).
- A form says which fields are required (RGAA 11.10), and a screen reader announces each
  required field.
- In a long dialog, the field that gets the focus no longer hides under the buttons, and the
  title no longer goes under the close button. A dialog of a fixed height ends above the bottom
  of a short screen.
- Two quick clicks on "Create token" make one token, and its secret stays on screen.
- A "New" badge that a person saw does not come back when a new version is announced.
- The toolbars of the list pages wrap on a narrow screen: the search of Users, Workspaces, Roles,
  Members and Runners no longer shrinks to a few letters, and the toolbar of Projects no longer
  overlaps.
- A redirect of the router keeps the query of the URL.

## [0.7.7] - 2026-12-07

### Added

- The license of the code: the Functional Source License 1.1, ALv2 Future License (`LICENSE`).
  Each version becomes Apache-2.0 two years after its release.

### Fixed

- A taller node (variables, ports or a detached row) dropped on the canvas no longer covers the
  node below it: once measured, it moves to the nearest free spot for its real size.

## [0.7.6] - 2026-12-02

### Added

- A "Release notes" page in Help shows the changes of each 0.7 version: the highlights, then each
  new feature, improvement and fix. You can filter by type of change, search the notes, copy a link
  to a version and open each version from the command palette. The What's new dialog now shows only
  the highlights of the latest version, with a link to this page.
- A command of `@scylla/core-sdk` can set `order`: in the command palette, among the rows that match
  as well, the lower order comes first.

## [0.7.5] - 2026-12-02

### Added

- The instance settings page has a "Waiting jobs per pipeline" field. It sets how many jobs a pipeline
  can keep waiting for an agent (30 by default, 0 for no cap).
- A job that the server dropped because the queue of its pipeline was full shows as cancelled with
  the reason "queue full" in the jobs table, the job page, the run tooltips, the dashboard widgets,
  the project card, the pipeline panel and the command palette. The notifications and the activity
  show the new `pipeline.queue_full` event.
- The What's new dialog has a 0.7.5 tab, "Minor fixes and improvements", with no new badge.

### Changed

- A skipped fire of a cron trigger shows as skipped, with its reason in your language, in the
  triggers list, the pipeline panel and the Schedules widget.
- The admin pages now use the full width of the frame. The permission grid of the role editor no
  longer cuts its last column, and the hint text under each title keeps a readable width (PR #196 by
  RemFdz).

### Fixed

- On a narrow screen, the What's new dialog scrolls its tab strip to the tab that plays.

## [0.7.4] - 2026-11-30

### Added

- The welcome dialog now starts with 3 use cases of the CI/CD: tests at each push, a Docker image, a
  deploy. New pipeline offers each of them as a starter with its steps, its variables and its named
  secrets, and the empty Pipelines page and the command palette open them. After Create, the tests
  starter opens the form of its push trigger. The empty list box fits its content, and the starter
  cards line up.
- The delete dialog of an agent shows the command that removes the agent from its machine. The
  "Agent deleted" message has a button that copies this command.
- The empty library now has an Open a pipeline button, and the empty marketplace tab links to the
  marketplace. The empty palette of the editor tells how to save nodes to the library.

### Changed

- The install step of a new agent now says, under the Linux command, that the script adds its
  service user to the docker group. With the runtime None, the line says that the script does not
  add it.
- CONTRIBUTING describes feature branches into main, and a release cut from main: the version bump
  in the release commit, and the tag on that commit.

### Fixed

- The Add members dialog accepts a typed email at once: the Add button turns on, an Invite row
  shows, and Enter, comma, space, Tab, paste or leaving the field make a chip. A click on Cancel or
  Add works when an email is typed: the email becomes a chip after the click, so the buttons do not
  move. With an empty field, the button reads Add members with no number and stays off. The dialog
  opens clean after Cancel, Close or Escape.
- A node that you drop on the canvas of the pipeline editor now goes to the nearest free spot. It no
  longer overlaps other nodes.
- The glyph avatar editor shows the straight-line shapes when the glyph uses a gradient, and the
  shape tiles change color with a smooth fade.
- A glyph avatar with a rotation or a size below 100% now fills its corners. The tint and the
  shoulders go to the edges of the avatar, so the plain background color no longer shows in a
  corner. An avatar with no rotation and a size of 100% or more keeps its look.
- The breadcrumb shows the new name of a pipeline at once after you rename it.

## [0.7.3] - 2026-11-27

### Added

- A Mail page in the administration of the server (Admin > Mail, after Settings) sets the SMTP relay
  that sends the mails of Scylla, with no restart: host, port, security (TLS on connect, STARTTLS or
  no encryption), user name, password or API key, and sender address and name. A provider list
  fills the host, the port and the security for Scaleway TEM, LWS, Brevo, Postmark, Amazon SES and
  Mailjet, and tells what to type as the user name and the password. The password is write-only:
  the page shows only "Set" or "Not set", and an empty field keeps the saved password. "Send a test
  mail" sends a mail at once through the saved settings and shows the answer of the mail server, or
  its error. "Use the server default" removes the settings and the saved password after a
  confirmation, and Scylla uses the mail server of its configuration again. The page needs the
  permission to manage the settings of the instance.
- Each password field has a button to show and hide the typed text.
- Each project can have its own icon: a glyph of the icon set with a theme color or a free color, or
  an uploaded image. The icon shows on the project card, in the projects of the sidebar and in the
  project header, where a member that can edit the project opens the icon picker. A color with low
  contrast shows as a solid tile.
- A new projects page. Each card shows the linked repository, a badge with the count of failing
  pipelines, the first pipelines with their status, branch and time, and the last job or the next
  cron. A click on a pipeline opens its jobs, and its Run button runs it in one click. The page has
  the counts of the workspace, a search ("/" goes to it, Escape clears it), the filters All, Failing
  and Running, and a sort by name, last job or failures first, all kept in the URL. "Show more"
  replaces the page numbers: 6 cards (3 on a phone), then 12 more each time.
- Each user can set a profile photo in Account > Profile: an uploaded image, or the initials on a
  color. The photo shows in the account menu, in the account header and in the member lists. An
  admin of the workspace can set the icon of an agent on the agent page, with the icon picker of the
  projects: a glyph with a theme color or a free color, or an image. The icon shows in the list of
  the agents, on the agent page, on its jobs and in the member lists.
- A new account that signs up with GitHub or an OIDC provider gets the photo of the provider as its
  profile photo. If the download fails, the account keeps the initials. In Account > Profile, "Use
  my <provider> photo" makes the photo of a linked account the profile photo again, after a
  confirmation when a photo is set.
- The projects page has groups, pins and a custom order. A member that can edit the projects creates
  a group with "New group", and opens, closes, renames, moves or deletes each group section, which
  shows its count and its health. Each person pins projects in a "Pinned" zone at the top. The menu
  of a card has Pin, Change the icon, Move to group, Move up and Move down, Edit, Duplicate and
  Delete. The sort has "Custom order", the default, and in this order the "Reorder" mode lets you
  drag the cards to a group, to a place or to the pins: Done saves the order, Cancel or Escape
  reverts it. On a phone, the page has no Reorder, no New group and no Select all.
- The What's new dialog now moves to the next version by itself, with a progress bar and a slow
  scroll, and loops until you close it. Any input pauses it, and it starts again 1.8 seconds after
  the last input.
- Each workspace can have its own icon, with the icon picker of the projects: a glyph with a theme
  color or a free color, or an uploaded image. A new workspace shows a building on a grey tile. The
  icon is in the forms that create or edit a workspace, in the workspace switcher and its list, and
  in the header of the workspace settings, where a member that can edit the workspace opens the icon
  picker. Each project group can have a folder color: a theme color or a free color. The color is in
  the forms that create or rename a group, on the folder of the group header (a click opens the
  colors) and in "Move to group" of a card. The sidebar of the projects shows the structure of the
  projects page: the pinned projects, each group with its folder color, then the projects with no
  group, in folding sections that the page and the sidebar share. A dot shows on a project with a
  job that runs.
- In the reorder mode of the projects page, you can also move the groups: drag the handle of a group
  header (the sections stay open, and a line shows the new place), or use the keyboard (Space lifts
  the group, the arrow keys move it, Space drops it and Escape cancels). On a phone, "Move up" and
  "Move down" in the group menu move the group. "Done" saves the order of the groups and "Cancel"
  forgets it. Each section of the projects page can have its own display: comfortable cards, compact
  cards, a list or tiles, and a denser display shows more items before "Show more". "Display" in the
  toolbar sets the display of the page, and "Apply to all sections" gives it to each section. The
  menu of each section, also of Pinned and No group, sets the display of that section. Each person
  keeps the choice for each workspace. On a touch screen, the "+" and "..." buttons of a section
  header are larger.
- Glyph avatars (DiceBear "Glyphs", CC BY 4.0). An editor with a large preview gives the 35 shapes
  and the Scylla head, the colors of the figure and of the background (solid, linear or radial), and
  mirror, rotation and size. A person opens it from the profile photo card or the command palette,
  and the icon picker of an agent or an app has an Avatar tab. Activity shows the
  Scylla head for a change that Scylla made. The account page shows the credit of the style.
- What's new: click an item to open its page or start its action, such as the command bar.
- A soft light halo shows behind the content when you push past the end of a page, a second sidebar
  or a dialog.

### Changed

- What's new shows one tab for each version, an icon tile for each item, and new, clearer texts. It
  opens again one time for each user. The 0.7.3 tab announces the new Projects page, the icons and
  avatars of projects, workspaces, people, agents and apps, the search bar that finds more, and the
  smoother interface. The Projects link of the sidebar shows a "New" badge until you open it.
- The search bar shows five filters (Pages, Actions, Projects, Library, Team and infra). A filter
  with no result hides while you type.

### Fixed

- Job page: the job title row now wraps on narrow screens, so the page does not scroll sideways.
- The verify email page no longer shows a raw server message in a toast for a link that is not
  valid.
- On the job page, the Report row of Details shows the last state of the report when the job ends.
  Before, it showed "In progress" until a reload.
- Escape and a click outside now ask to skip the tour at the first step of a tour.
- The form to send the verification link again no longer shows an email error before the user types.
- The report icon in the jobs list now updates when a job ends, with no reload.
- The report icons of the jobs list stay on screen when a job changes status, and a new job shows in
  the list with no refresh.
- The forgot password and sign-up pages no longer show a form error before the user types.
- The What's new dialog keeps the same height on each tab, and only the tab panel scrolls.
- The page not found inside a workspace now shows the navigation of the workspace, not endless
  loading placeholders.
- Job page: the agent of the job shows with its own icon in the header and in Details, in place of a
  generic server icon. An agent with no icon shows the default agent icon. The agent icon card and
  its dialog now name the same places: the list of the agents, the agent page and the jobs.
- A project URL with an unknown project id, or an id with a wrong form, now shows the "Page not
  found" page with no project sidebar, no crumb and no error toast, and no longer sends the user to
  the dashboard.
- Each form that creates or edits a project or an app has an icon field: Edit of a project, a new
  regular project, a new project from GitHub, a new agent and a new app (API token, CI identity or
  key pair). The field shows the icon, opens the icon picker (a glyph with a theme color or a free
  color, or an image) and has Reset. Save keeps the icon with the other fields, and Cancel removes
  the change. If the item is created but its icon is not saved, an error message tells it. The page
  of each app shows its icon and has the icon card, and the app list shows the icon of each app.
  "Change the icon..." on the project card and the icon of the project header stay as shortcuts.
- In the reorder mode of the projects page, the drop slot now follows the dragged card: it goes to
  the place nearest to the center of the card, wherever you hold it, also on more than one row and
  between the cards. The other cards slide to their new places, the card goes into its slot when you
  release it, and Escape sends it back. The page does not move when the mode starts or stops, and
  shows no skeleton or old order: "Done" and "Cancel" take the place of "Reorder" and "Display", and
  the other controls stay in their place, disabled. With no pin, the drop zone of the pins shows
  over the toolbar only during the drag of a card. The controls cross-fade, and the drop slot and
  the drop zones fade in and out. With reduced motion, each change is instant.
- Dialogs, alert dialogs, side sheets, tabs, field messages, table rows, cards, badges, banners,
  empty states, folding sections and the selection actions of a list header now have a short motion
  when they appear, go away or change: a fade with a small rise, a fold in height, or a roll for a
  count. A fade or a fold takes 150 to 250 ms, the exit is shorter than the entry, and a page that
  opens shows no motion of its parts. With the reduced motion setting of the system, each change is
  instant.
- In the dark theme, the rail and the second sidebar are now lighter than the page.
- The corner logo is larger.
- The profile initials take a free color, as the icons of the projects and the agents: the theme
  colors, or a color picker with a hex field. The initials stay readable on each color, in the light
  and the dark theme. The photo or the initials color of a person now shows in each place: the rail
  button and the account menu, the account header, the member lists, the role holders, the command
  palette and the activity of the dashboard. The palette and the dashboard also show the icon of
  each project and agent. A click on your own avatar (the account menu, the account header) opens
  the editor of your photo.
- Projects page: each group now has a "+" in its header, "New project here" in its menu and a ghost
  card to create a project in this group, and the project forms have a Group field. The sidebar and
  the search bar also open a new project in a group. A folded group shows one line with its first
  projects and "+N".
- Each empty list now has its add action, for a person who can add: the pipelines of a project (New
  pipeline), the jobs of a pipeline (Run), the triggers, the secrets, the members of a workspace or
  of a project (Add members), the personal tokens, the agents and the apps. An empty Capacity widget
  adds an agent, and an empty Pipelines widget adds a pipeline in its project, or a project. The
  list of the dashboards has a "+" on its title. The search bar has "Add members" and "Add members
  to this project".
- The search bar (Ctrl K) now finds the project groups, the dashboards and the fragments of the
  library. It also asks the server for the jobs (by their number "#...", branch, pipeline or
  project), the triggers, the secrets of each project (names only), the users of the instance (for
  an instance admin) and the packages of the marketplace: 200 ms after the last key, from 2
  characters, with a small "Searching..." line. Each kind shows only to a person who can open its
  pages. A group row shows the folder color of the group and its number of projects, and opens the
  projects page on this group: the group opens, comes into view and its header flashes once. A
  dashboard row tells if the dashboard is personal or shared, and names the person that shares it. A
  project row shows the icon of the project and its group, with the folder color. A failed job has
  "Rerun...", a trigger has "Disable..." or "Enable", and a secret has "Copy" for its name, never
  its value. The recent list keeps these rows too. The rows fade in.
- Workspace switcher of an instance admin: your workspaces show first, then the 5 workspaces of
  other users with the last activity, each with its icon and its owner, and the entry "All
  workspaces…". The search also finds a workspace by the name, handle or email of its owner. A new
  page, Administration > Workspaces, lists all the workspaces with their icon, owner, members,
  projects, creation date and last activity, with a search, an order and pages from the server. In
  the command bar, a workspace row shows its icon, its owner, your role and its counts, and no part
  of its id.
- Each place that names a workspace shows its icon: the notification rows and their workspace
  filter, the invitation rows, the scopes of the member pages, and the Workspaces column of Admin >
  Users, with the owner of each workspace. A notification row and an open invitation also show the
  avatar of the person who acted. On a phone, the sidebar sheet shows the links of the modules, for
  example the projects. In the projects of the sidebar, a project with a failed last job shows a
  failed status, and a folded group keeps a mark for a project that runs or failed.
- The search palette no longer cuts its left edge when many filter chips show. The chip row now
  scrolls in its own box.
- The count of the row "All workspaces" in the workspace switcher of an instance admin now shows the
  total of the page that it opens, with the own workspaces.
- The status "No run yet" is now a dashed ring. It no longer looks like the drag grip of the Reorder
  mode.
- A group of the projects page (with Pinned and No group) and a section of the second sidebar now
  open and fold in one smooth move. The header that you click stays in place. Only the content below
  it moves, one time, with no jump when the cards and their pipelines load. With a reduced motion,
  nothing moves.
- A click moves less of the UI. The submit buttons of the dialogs keep their width while they save
  ("Create" and "Creating...", "Save" and "Saving..."), and the Save button of the pipeline editor
  shows its spinner in place of its label. On each list page, a selection does not move "Select all"
  and "New": "Clear" and "Delete" come on the left, and "Select all" stays in its place, disabled
  when all items are selected. The widgets of the dashboard do not move down when the edit mode
  starts, and the bar of the dashboard on a phone keeps its height. The row actions of the workspace
  switcher keep their room. A legal document keeps its Save button in place, disabled until a
  change, and its preview has the size of its text. The buttons of the App wizard and of the tour
  introduction keep one width at each step. The pages keep the room of the scroll bar, so a page
  that grows does not move to the left.
- An empty group now shows in the second sidebar and the phone menu with a "New project" row, and
  the group menu has a "Folder color..." item.
- The icon dialogs and the pipeline export dialog keep one top edge and one minimum height, and
  their buttons stay at the bottom, so the tabs and the buttons no longer move when you change tabs.
- Opening a folded project group no longer waits for the network: the page reads the pipelines of
  the folded groups in advance, so the group opens in one motion.
- The project menu marks the place where the project is now, and a drag of a pinned card onto the
  pins shows that it is already pinned.
- A form no longer keeps an empty line under each field. An error line now slides in under its field
  and slides out when the error goes, and the fields below move with it.
- The icon field of each create and edit form (project, workspace, agent, app) is centered: a large
  preview, then "Change the icon" and Reset under it. "Change the icon" opens the icon editor on a
  second screen that slides in, with a Back button and the chosen icon next to its title. In a
  dialog, the dialog keeps its size and Escape goes back first. The colors of the icon picker are
  centered, and the drop zone of the Image tab fills the tab.
- Each field error in the forms of the app (mail settings, triggers, pipeline editor, roles, GitLab
  token, and others) now slides in and out like the other errors, and the fields below move with it.
- The icon editor tabs can be clicked again, and switching between the Icon and Image tabs on a page
  no longer moves the fields below.
- The description of a project is now a text area. It grows with the text, you can drag its bottom
  edge, and a counter shows near the limit.
- The profile photo card shows one preview and one kind of photo at a time: choose Initials, Avatar
  or Image, then see only the options of that kind.
- The avatar editor uses the full dialog: colors are under the preview, shapes are smaller, and a
  fade shows when more content is below.
- The projects page, the second sidebar and the dashboard show the state of the jobs that the server
  gives. A job that waits for an agent shows "pending", not "running": the counts, the Pending
  filter, the group headers, the cards and the sidebar mark have a pending state. The Pipeline
  widget shows the job that runs or waits, not the last ended job, so it does not show "orphaned"
  for a pipeline that runs.
- Glyph avatar scroll area now keeps hidden descendants inside it.
- Projects page, reorder mode: a dragged card goes into "Pinned" or into a group as soon as the
  pointer is over it, also a folded or empty group. The card follows the pointer, the other cards
  move aside, and a drop on a section that already has the card says so. The dashboard editor uses
  the same drag, and the keyboard can move a card or a widget (Space, arrow keys, Escape).
- The agent page has 5 tabs: Overview, Jobs, Activity, Settings and Machine. The URL keeps the open
  tab. The header shows the status on the line of the name and has a menu with the actions of the
  agent; the app page has the same menu. The Jobs tab filters the jobs by state, searches them and
  shows 10 more at each click. The Activity tab shows less for an agent with few days or no job.
- The Dashboard side panel now shows the end-of-scroll glow, like the other second sidebars.
- The Color row of the Icon tab in the agent and app icon dialog shows in full, with no second
  scroll bar.
- A pipeline with a waiting job now shows a turning ring and "Job pending for" time, not the ring of
  a pipeline with no run.

## [0.7.2] - 2026-11-25

### Added

- A "Copy link" button in the top bar of the pages that a member opens again from a link: a job, a
  pipeline, its jobs, a project, a fragment, an agent, an app, a package and a dashboard. It copies
  the link and tells who can open it. On a phone, it opens the share sheet. The filters of the jobs,
  the branch and tab of a file pipeline and the tab of a package are in the link. A private
  dashboard has no button. In English and French.
- The command bar has a short tour and shows examples to try when it is empty. Start the tour again
  from Help & tours.
- A click on the start node of a saved pipeline or a file pipeline opens its triggers in the side
  panel. The panel shows the triggers of the file as read only, and the schedules and webhooks of
  Scylla with a switch, an edit and a delete. Each trigger shows its last run and its next run. You
  can add a schedule in the panel. The start node shows the number of triggers. In English and
  French.
- A project that takes its pipelines from the repository files keeps its Scylla pipelines in the
  same list, with a source badge on each row. The editor refuses a name whose key a pipeline file
  already has, and tells which file. A workspace admin allows the push, pull request and tag
  triggers of a Scylla pipeline in such a project, after a warning, and can revoke them. In the
  merge rules, a Scylla pipeline stays off, tells why, and opens its export to a file. In English
  and French.
- The log viewer has a text size field with - and + buttons, from 10 to 32 px, next to the S, M and
  L sizes.
- A "Send the link again" button for an email that is not verified: on the sign-in page, on the
  page after sign-up, and on the page of an expired or used verify link. In English and French.

### Changed

- The command bar underlines the letters of each result that match the text that you typed, also
  with a typing error.
- The job page shows the nodes beside the log, in a list or as the graph, and only the log scrolls.
  The log shows the terminal colors, has a search with a counter, goes from error to error with E
  and Shift+E, and opens in full screen with F. Display settings stay in the browser. A link keeps
  the node, the full screen and the line (#L150). In English and French.
- The Triggers panel of a Scylla pipeline in a GitHub project shows the Git events opt-in: Push,
  Pull request and Tag stay off until an admin allows them.
- What's new shows the 0.7.1 and 0.7.2 highlights first, then the 0.7.0 highlights. The dialog opens
  again one time for each user, and each highlight keeps the seen flag of its version. In English
  and French.
- A sign-up with an email that is not verified sends a new verify link. The page after sign-up
  shows the typed email and the address that the mails come from, and tells you to look in the spam
  folder. In English and French.
- The Details panel of the job page is shorter: one row for each of Run, Source and Report, with
  each fact on one line.

### Fixed

- Two flaky tests no longer fail the CI at random.
- The pipeline editor accepts a name with spaces, like the server. It now refuses only an empty
  name, a name longer than 100 characters and a name on more than one line.
- The Save button of the pipeline editor no longer leaves the page. The editor stays open after a
  save.
- The dashboard widgets open their pages. A pipeline name, a job, a mark of a run, an agent, a
  trigger, a project and an activity event are links, so a middle click opens a new tab, and a
  tooltip tells what a click opens. A bar of one day or one week shows that period on the dashboard.
- Each widget kind in the widget picker has its own preview icon that looks like the widget.
- The read-only page of a file pipeline lets you look at the pipeline. A click on a node, or Enter
  on a focused node, shows each field of the node in the side panel, with the script, a Copy button
  and a way back. The view fits the full graph, and you can drag the nodes or click Arrange: Scylla
  keeps their places, and the file and the version do not change.
- The fragment page no longer shows a separator dot at the start of the line under the title when
  the fragment has no description.
- The reason of a pending job that waits for agent labels starts with a capital letter and says
  "label" for one label.
- The page that creates a pipeline has the "Agent labels" button of the editor. Create saves the
  labels with the pipeline, so its first job goes only to an agent with each label. In English and
  French.
- The command bar (Ctrl K) has a What's new entry. It opens What's new like the user menu item.
- A node dropped on the pipeline canvas joins the closest node before it, shows a dashed preview of
  its link, and Alt drops it with no link.
- Full editor and Cancel in the new schedule form of the Triggers panel no longer create the
  schedule.
- The command bar tour keeps the focus in the search field, so Tab still changes the filter. The
  example searches show right below the field.
- The descriptions of the widgets in the widget picker all start with a capital letter, and the
  statuses in the Runs per day tooltip use one case.
- The What's new row now shows in the command bar when the field is empty.
- Create and Save are now off, with the reason, while the typed pipeline name is the key of a
  pipeline file.
- The "Try a search" examples now show right below the field during the command bar tour, also when
  you have recent picks.
- Create and Save turn on as soon as the typed pipeline name is free, also after a click on the off
  button.
- The legends of the Runs per day, Timeline and Webhooks widgets now use capitalized labels, like
  the tooltips, and the Run duration widget text writes p50 and p95 in lower case.
- The Follow button of the job log viewer now turns on again after you turn it off. A finished job
  shows a "Go to the end of the log" button in its place.
- The "Find anything fast" tour now goes to its end: opening a result continues the tour on the new
  page, and Escape or a click outside the bar asks to continue or leave.
- The French job page shows the no-break space before a colon in two texts, with no broken
  character.

## [0.7.1] - 2026-11-24

### Added

- Agent labels. The agent page has a Labels card, where the admins of the workspace add and
  remove labels, the agent list has a Labels column, the pipeline editor has an "Agent labels"
  button, and the job page shows the labels of the job and why a job waits for an agent. In
  English and French.

### Changed

- The checks of a pull request run in Scylla, on a Scylla agent (`.scylla/pipelines/ci.yaml`), not
  in GitHub Actions.

### Fixed

- The Secrets page shows a clear empty state. The Library search and tab texts say "workspace". The
  GitLab self-managed choice no longer wraps. The tour prompt shows the same step count as Help.
- Pipeline names are links to the jobs. List headers line up with their columns. Job IDs show the
  end of the ID. Long workspace lists in Admin users end with an ellipsis.
- Dashboard shows "Times in UTC" once, the trigger form text uses "local time", the mobile dashboard
  name ends with an ellipsis, and the job and fragment graphs are easier to read.
- The pipeline editor is usable on a phone and a tablet. In a narrow blueprint, the side panel goes
  under the canvas, the pipeline name has its own row, and the canvas toolbar shows icons only. The
  breadcrumb of the current page no longer goes under the menu icon.
- Show one "Service unavailable" banner, and reload the page when the API answers again, when the
  server is in maintenance or down.
- Breadcrumbs of agents, apps and fragments show their name, and the pipeline crumb has no hash. The
  unknown page of a workspace keeps the shell. The account header hides an empty username badge. The
  user menu opens What's new again.
- The cookie page lists the key of the width of the side panel of the pipeline editor. Tables of
  legal pages wrap long text, and the table of contents marks no section at the top of the page.
- The delete account dialog no longer asks for a password when the account has none.

## [0.7.0] - 2026-11-24

The web app of the new backend. A host repo or an extension must read the **Breaking** entries of
Changed.

### Added

**Pipelines**

- Conditional nodes in the pipeline editor: the If, Switch and Merge nodes choose the next nodes
  from a value or from the output of a node, and the error port of a node takes its failure.
- The library of a workspace. A box selection of nodes, or one node from its inspector, is saved to
  the library with a name, tags and parameters, and becomes one linked block. The Select button of
  the blueprint toolbar makes a drag draw a selection box, as Shift does. The Library tab of the
  palette inserts a fragment on a link or in empty space. A block links a version: a new version is
  proposed, never forced, and a block can be detached as an editable copy. The Library page has a
  search, the tags and the favorites, and the page of a fragment shows its nodes, parameters,
  versions and usages.
- The marketplace, on `MarketplaceService` of the marketplace that Scylla hosts
  (`VITE_MARKETPLACE_API_URL`, else `VITE_API_URL`). The Marketplace page lists the fragments that
  teams share, with a search, a sort and filters on the publisher, the category and the stack. The
  page of a package shows its steps, parameters, versions and what it needs. A package is added to
  the library linked, to get the new versions of its publisher, or as a fork that the workspace
  owns. A fragment of the workspace goes public as `@workspace/name` after checks on its secrets,
  descriptions, private addresses and references to the workspace. The marketplace shows the stars
  of the packages.
- The places of the nodes are part of the pipeline: all members see the same canvas, and a place
  stays after a reload. A saved node saves its place at the end of a drag.
- The pipeline editor exports a saved pipeline as a TOML, YAML or JSON file for the repository, to
  copy or to download. It asks before you leave with unsaved changes, and an icon shows the state of
  the save.

**GitHub and GitLab**

- The settings of a workspace have an Integrations page: an admin connects GitHub (with the Scylla
  GitHub App) or GitLab.com (with the token of a service account), and sees the state, the event
  mode and the token expiry of each connection. The administration has a Git providers page: an
  instance admin creates the GitHub App of a self-hosted server with the GitHub manifest flow.
- A project has a repository page: link a repository, see how Scylla gets the new commits, send a
  test webhook, turn the reports on or off, take the pipelines from the files of the repository,
  and block the merge of a pull request until a pipeline passes. A new project can be linked to a
  GitHub repository at its creation.
- A pipeline from a file of the repository has a read-only page: the graph, the text of the file,
  its triggers, its checkout and its errors, at a branch or a tag. With a linked repository, Run
  asks for a branch, a tag or a commit SHA, and the jobs can be filtered by branch, event, author
  and pull request.
- The trigger editor has the Push, Pull request (Merge request on GitLab) and Tag triggers, and the
  conditions of a webhook on a header or on a field of the body. A delivery that does not match
  shows as Skipped, with the reason.
- The page of a job shows its commit, the checkout as its first step, the errors of an invalid
  pipeline file, and the reports to GitHub or GitLab with Retry now. An editor approves or rejects a
  run from a fork, which gets no secrets. The jobs table has a Source column.
- `docs/git-providers.md` tells how to set up GitHub and GitLab for a server.

**Machines**

- The agents and the apps are under Machines. "Add an agent" is a page (`/agents/new`) with three
  steps: the name and the access, the install, and the connection. The install has a tab for
  Linux, macOS, Windows and Docker, and each command names the server.
- The page of an agent shows its machine (the versions, the container runtime, the features and the
  missing features), the update and the uninstall commands, and a timeline of its jobs since it
  joined (7 d, 30 d, 90 d or all). An agent shows "Update needed" or "Incompatible" from its agent
  protocol.
- A new app takes a token, a CI identity or a key pair. The list of the apps shows the credentials,
  the access and the last use of each app, and the page of an app manages its credentials and shows
  its stats.
- A run warns when the job needs a container and no connected agent has a container runtime. A job
  that waits for an agent with checkout names the online agents that cannot get its code.

**Workspaces, members and roles**

- The Access group of the sidebar: the members and the roles of a workspace, the access of a
  member, the holders of a role, and the apps of the members. Workspace owner is a built-in role,
  and the last owner stays. A member and a holder show if they are a person, an agent or another
  app.
- The New role page has one tab for each level of the role, a box that selects or clears a tab, a
  row or a column, and "Copy from a role" with Undo. The editor of a role changes its level while
  the role has no holder. In the roles list, the Holders cell opens a card with the holders.
- Invitations to a workspace by email, accepted or declined in the inbox.
- The General page of the workspace settings has a time zone field.
- The administration of the server is at `/admin`: the users and their instance roles, the limit of
  the workspaces, the Git providers, and the legal settings.

**Notifications and search**

- An inbox: the bell of the top bar has a badge and a short popover, and the page `notifications`
  has its views in the second sidebar, a selection, pages and keys. It shows the failed runs and the
  notices of the Git connections, and it is also on the first-workspace screen and on the personal
  pages.
- The search of the top bar is a command bar (Ctrl K or Cmd K). It finds pages, tabs, projects,
  pipelines, agents, apps, people, roles and secrets, also with a typing error, a QWERTY or an
  AZERTY keyboard and no accents. It changes the theme and the language, opens the inbox, opens a
  form and runs a pipeline. It never deletes, and a run asks for a confirmation.
- A menu with a long list takes text: the member to add, a project, a secret, a dependency of a
  node and the roles. The search reads the name, the handle, the email and the description.

**Accounts, legal and privacy**

- The sign-in on `AccountService`, with a session cookie and its refresh, the page of a failed
  sign-in, the link of a provider with the password of the account, and the mark of each provider.
  After a sign-in, the mark of the sign-in page flies onto the logo of the dashboard.
- The theme, the language, the node style, the last workspace, the seen flags and the tour follow
  the person to a new device. `localStorage` stays the read copy, and the app works when the server
  does not answer (`platform/user-state`).
- The account page has the change of an email, the linked identities, the personal tokens (with a
  switch on the instance and on each workspace), an About section with the edition and the versions
  of the web app and of the server, and a Privacy section with the download of the data of the
  account.
- The legal pages `/legal/<kind>`, with their links under the sign-in pages and in the user menu,
  and the page "Legal and privacy" where the instance admins set them, with "What changes" for a new
  version of the terms.
- The acceptance of the terms of service: a box on the sign-up form, and a full-page step that asks
  each user to accept a new version, with "Decline and delete my account".
- A registry of each cookie and each storage key, shown on the cookie page, and a consent framework
  (a banner and the cookie settings) that stays hidden while each tracker is exempt. Global Privacy
  Control is a refusal.

**The look and the frame**

- The look of the design: a double sidebar (a rail of the sections and a second sidebar of their
  pages, with a width from 140 px to 400 px), the switch of workspace and the bell at the right end
  of the top bar, the logo above the sidebars, new colors (a darker dark theme), the fonts Funnel
  Sans, Funnel Display and JetBrains Mono, compact buttons and fields, and a skeleton for each
  loading state. Agents, apps and personal tokens show as cards on a phone.
- A page that fails to load or to render shows an error in its place, with "Try again", and the
  rest of the app keeps working. A write that the server refused because the item changed in the
  meantime is shown as such, and the page reloads what the server has.
- For the developers: `pnpm test:file`, `pnpm test:name`, `pnpm test:dir` and `pnpm test:changed`
  run a part of the tests; end-to-end tests with Playwright against a real CE server; Dependabot for
  npm and GitHub Actions; `pnpm tokens:export` writes the design tokens for Figma; `pnpm ui:catalog`
  opens a visual catalog of `@scylla/ui` (Storybook); `gen-proto` takes the files of each proto
  root, so a host root adds or hides a file.
- For the extensions: `ScyllaModule.commands` and `NavLink.keywords` for the command bar,
  `notifications.kinds` for the view of a notification, `NavLink.heading`, `NavLink.params`,
  `NavLink.danger` and `NavSectionDefinition.noRailItem` for the sidebar,
  `ShellContributions.secondSidebarLinks` and `ShellContributions.bottomInset`, the `Identity`
  component and the `chip` snippet of `SearchSelect`, `Popover` in `@scylla/ui/primitives`, and the
  `overlay` token.

### Changed

- **Breaking:** the app runs on the API of the new backend. The protos come from the submodule
  `protos` (`scylla-protos`), and the code and each text say workspace, not organization.
- **Breaking:** `NavSectionDefinition` of `@scylla/core-sdk` has no `header`. Use `railItem` or
  `within` to place a section in the rail, and the new `brand` and `topBarEnd` of
  `ShellContributions` for the logo and a switcher.
- **Breaking:** `ScyllaErrorCode` of `@scylla/base-sdk` has two more members:
  `MALFORMED_RESPONSE` (the server answered without the entity it must carry) and
  `UNSUPPORTED_RESPONSE` (it answered with a value this build cannot read). A map over every code
  must list them. `required` of the shared gRPC wrappers gives the first.
- The server holds the build of this app in its binary and serves it on its one port. The build
  must have no `VITE_API_URL`, so the app calls the origin that serves it. Vite on a second port is
  for development only.
- The "What's new" dialog announces 0.7.0: the conditional nodes, the library, the marketplace, the
  command bar, the inbox, Machines, GitHub and GitLab, and the new look. The packages have the
  version 0.7.0.
- A workspace opens on its dashboard, not on the list of projects. The second sidebar of the
  projects shows each project of the workspace.
- The sign-in, the sign-up, the password reset and the other public pages have no card: a panel
  shows the Scylla mark, and the content is on the axis of a centered column.
- The dialog that changes the roles of a member is a checklist: each role shows its description, or
  why it is locked, and each change applies at once.
- The list of the pipelines shows up to 30 jobs of each pipeline as bars, and the height of a bar
  shows the duration of its job. A hover on the name of a pipeline shows its pass rate, its median
  duration and its failures.
- The filters of the lists use one segmented control. The roles lists show the level and the type
  of each role beside its name, and the resources of the role on one line.
- All the actions that delete, remove, revoke, disable or deactivate are red, and in a menu they
  come last, after a separator. A radio, a checkbox or an icon in a card is centered vertically on
  the whole card.
- Buttons no longer zoom on hover: a hover only changes the color.
- The language is in the user menu, the crumbs name the section, and the header of a list shows its
  count with no "in total".
- The libraries of the front are at their latest versions: Vite 8 (Rolldown), Lingui 6, ESLint 10,
  Babel 8, and the new minor versions of Svelte, bits-ui, TanStack and CodeMirror.

### Fixed

- A full lint no longer reloads the TypeScript server each time it passes from a `.ts` file to a
  `.svelte.ts` file. It takes 30 s in place of 4 minutes, also in a host repo that uses
  `tooling/eslint.js`.
- A change from another tab or from another person shows when the tab shows again and when the
  browser is online again. Before, it showed only after a navigation or a reload.
- A failed refetch no longer removes the editor of a pipeline, the editor of a role or the account
  page with what the user typed.
- A URL with no page shows "Page not found" and a link to the app. Before, it went to the sign-in
  page, so a signed-in user looked signed out.
- The guided tours: the ring stays on its target and follows a scroller, the card does not cover
  the target, an open menu or a field to fill, and a tour does not rewind while a page loads.
- The blueprint of the pipeline editor opens on a still canvas, with the nodes in the middle.
  Before, they showed on the left, and the view moved and zoomed while it centered on them.
- The connection point of a node shows when the pointer is near it, and only a pull makes a link.
- A job tells why it failed and why a node failed or was skipped, names its agent, and says when no
  log was written. A finished job is no longer called live. A long line of a job log wraps in the
  log panel, and the panel shows an error when the log stream fails.
- A new name of a project shows at once in the crumb, the sidebar and the search. The breadcrumb
  stays on one line, and only the id of the current page gets shorter.
- The first click after a dialog, an alert dialog or a sheet closes works. Before, the page did not
  take the pointer until the close animation ended.
- With reduced motion on, menus, dialogs and the phone sidebar no longer animate.
- The colors of the app follow the theme, also in the dark theme: the cards of the triggers and the
  secrets, the menu buttons of the rows, the access denied page, and the text of the destructive
  buttons and badges.
- The texts agree with a count ("1 job", "1 project"), and the days to an expiry are rounded.
- Dates, times, relative times, numbers, percents, sizes and durations use the language of the UI,
  also after a change of the language: "il y a 33 min", "0,7 par jour", "89 %", "24 Go" in French.
  The French texts say "la pipeline" and "Bibliothèque", use one word for a run, and have a
  no-break space before a colon.

### Security

- The sign-out removes the local data of the account: the workspace, the command history, the
  dashboards, the onboarding, the seen flags and the sync state. The theme and the language stay.

## [0.6.0] - 2026-11-01

### Added

- The scripting tab of the pipeline editor shows the nodes one by one: a list of the nodes by
  stage, the script of a node as shell code (with no JSON escapes), and its properties. Two nodes
  can be open side by side. The full JSON document stays available, to copy and paste.
- `copyToClipboard` in `@scylla/ui/utils`: writes a text to the clipboard, then shows a toast with
  the result. It takes the texts of its toasts, and tells whether it copied.

### Changed

- **Breaking:** `UserAccess` from `@scylla/base-sdk` is a union on `scope`. A system grant has
  no `organizationId` or `organizationName`, and only a project grant has `projectId` and
  `projectName`. Check `scope` before you read these names.
- **Breaking:** Code that touches an element is an attachment (`{@attach}`), not a Svelte
  action. `renderCodeMirror` from `@scylla/ui` takes its options as a getter:
  `{@attach renderCodeMirror(() => ({ doc, extensions }))}`.
- **Breaking:** A widget zone opens with the `WidgetZone` component of `@scylla/core-sdk`, not an
  attachment: `<WidgetZone point={loginPoints.footer} context={{ isPending }} />`. The injected
  components render in the owner's tree, so they read its Svelte context. A `replace` does not
  mount the owner's content. A widget injection does not change.
- A repository calls its gRPC client directly. The data source layer between them is removed.
- A mapper exports functions, not a class with static methods. A repository imports the mapper as
  a namespace: `grpcUser.toDomain(user)`, not `GrpcUserMapper.toDomain(user)`. No mapper is part of
  a public API, so no extension changes.
- **Breaking:** The node of a pipeline is `PipelineNodeEntity` in `@scylla/base-sdk` (it was
  `PipelineStep`). The pipeline editor says node everywhere, as the protos, the jobs and the
  dashboard do.
- Each module sorts its presentation by role, as `pipeline` does: `messages/`, `presenters/`
  (domain data → what a view shows), `mappers/` (a view format ↔ the domain), and `ui/` for the
  Svelte code. The rules of the backend move to the domain: the permission catalog of `roles`,
  the escalation rule (`holdsFullControl`, `holdsPermission` on the effective permissions of
  `@platform/authz`), the eligibility of a grant, the 5-field rule of a cron expression. Each rune
  file names its role (`.state`, `.effect`, `.adapter`, `.attachments`), and the test harness is
  `test/render.ts`.
- The domain of each module sorts its types by concept: the file of an entity holds every type
  that exists only with it (its parts, its inputs, its wrappers), and a struct file holds only a
  concept with no identity that stands alone. The transitions of the onboarding status move to
  the domain.
- **Breaking:** The extension that the app runs is `InstalledExtensionEntity` in
  `@scylla/base-sdk` (it was `InstalledExtension`).
- The pipeline editor does not save a pipeline that the server refuses: a name with spaces, a
  node id that the server does not accept, or two nodes with the same id. Save is disabled, and
  the header says why. The blueprint shows two nodes with the same id in red and does not
  change them; it no longer renames one of them without a word.
- The account page has a settings nav on the left and one page for each entry: Profile,
  Appearance, Security (password and sessions), Organizations and Danger zone
  (`account/<section>`). A short header above the nav shows the avatar, the name, the email and
  the badges. `account` opens the profile. On a phone, the nav is a row above the page.
- **Breaking:** `ScyllaResult` is removed from `@scylla/base-sdk`. A repository returns
  `Promise<T>` and rejects with a `ScyllaError`; a query returns the call
  (`queryFn: () => repository().list(id)`), with no `.unwrap()`. `grpcTransport` makes every
  failed call into a `ScyllaError`, so a repository only awaits its call. A `ScyllaError` takes
  its code as an option (`new ScyllaError(message, { code })`) and gives it as `code` (it was
  `getCode()`). `ScyllaError.from(error)` reads any thrown value. `refusalOf` takes the call:
  `refusalOf(repository().resetPassword(token, password))`. The entry point of scylla-base is
  `@scylla/base/scylla-error` (it was `@scylla/base/scylla-result`).

- **Breaking:** The domain types of `@scylla/base-sdk` take the name of their concept. In
  `authz`: `Principal` (it was `PrincipalEntity`), `Access` (`AccessEntity`),
  `EffectivePermissions` (`EffectivePermissionsEntity`) and `EffectiveScope`
  (`EffectiveScopeEntity`). `RoleKind` comes from `roles`, not from `authz`. In `roles`:
  `GrantableRole` (it was `GrantableRoleEntity`, and its `roleId` is `id`) and `CreateRoleInput`
  (`RoleCreationData`). In `apps`: `SecretLabelIssue` and `secretLabelIssue` (they were
  `SecretLabelProblem` and `secretLabelProblem`).
- **Breaking:** The id of a user is `id`, not `userId`: on `UserEntity`, `UserSummary` and
  `UpdateUserInput`. The id of a session is `id`, not `sessionId`.
- **Breaking:** `ProjectList` is a `PaginatedList<ProjectEntity>`: its projects are in `items`,
  not in `projects`.
- **Breaking:** `TriggerKind` is a union of literals (`'cron' | 'webhook' | 'unknown'`), not an
  enum. `UserAccessScope` and `AppAccessScope` are replaced by `AccessScope` of `authz`.
- **Breaking:** `MarketItem.descrption` is `MarketItem.description`.
- `JobEntity.status` and the status of a job of an agent are a `JobStatus`, not a `string`. A
  status that this build does not know is `unknown`.
- The domain rules of `AGENTS.md` say where a type goes when it is not clear: an input, a
  projection, a snapshot of the server, a reference, and a vocabulary that two features share.
- The "What's new" dialog announces 0.6.0: the scripting by node, the drag and drop on the
  blueprint, the safer pipeline saves, the role and trigger pages, the account page and the tables
  on a phone. The "New" badge is on the Roles link.

### Removed

- **Breaking:** `roleQueries.vocabulary` and `PermissionVocabulary`. No screen used them: the role
  editor reads the permission catalog, and `permissionLevel` gives the scope of a permission.

### Fixed

- A refused copy of the id of an app shows an error toast; before, the error was not handled.
- The form of a trigger no longer writes debug lines to the console.
- The pipeline editor no longer freezes on a loop of dependencies. The blueprint refuses a link
  that closes a loop.
- The blueprint of the pipeline editor keeps the cursor of the system: an arrow on the canvas, a
  pointer on a node. Before, it was a white hand that did not show on the light canvas.
- A query that the server refuses (`NOT_FOUND`, `PERMISSION_DENIED`, `INVALID_ARGUMENT`…) is not
  sent again three times: the page shows the error, or leaves a deleted resource, at once instead
  of after about 7 seconds. Only a network failure or a busy server is retried.
- A network failure is "Server unreachable" in every browser. In Safari, it was a server error
  with the text "Load failed".
- The error toast no longer shows the text of a server fault (`INTERNAL`) or of a bug in the
  page: it says "An unexpected error occurred". An error that is not a `ScyllaError` now shows
  this toast too; before, it showed nothing.

## [0.5.0] - 2026-10-12

### Added

- Account pages, with a password reset.
- The sessions and an identity card on the user pages.
- New agents pages. The access of an agent and the names of its secrets are configurable.
- Extension points on the members page, and a return path after the login.

### Changed

- **Breaking:** `@scylla/ui/shadcn` is now `@scylla/ui/primitives`, with one folder for each
  primitive.
- Each component is in a folder with its companions. Deep imports use the aliases.
- `CLAUDE.md` is now `AGENTS.md`. `CONTRIBUTING.md` explains how to contribute.
- The CI fails when a commit names an AI agent as its author or co-author.
- The protos pin is the one of Scylla 0.5.0.

### Removed

- The invitation permission.

### Fixed

- The JSON linting and the colors of the pipeline script editor.
- Menus take the focus when they open. The tooltip arrow is at the correct position. The
  sidebar collapses smoothly.
- The scroll content and the focus rings stay inside their containers.
- The user texts have no em dashes.
- Users with the manage role can see the extensions page.
- The tab title shows the version of the app. It said 0.4: the title now comes from the
  version of `apps/web/package.json`.

[Unreleased]: https://github.com/scylla-ops/scylla-web/compare/v0.8.7...HEAD
[0.8.7]: https://github.com/scylla-ops/scylla-web/compare/v0.8.6...v0.8.7
[0.8.6]: https://github.com/scylla-ops/scylla-web/compare/v0.8.5...v0.8.6
[0.8.5]: https://github.com/scylla-ops/scylla-web/compare/v0.8.4...v0.8.5
[0.8.4]: https://github.com/scylla-ops/scylla-web/compare/v0.8.3...v0.8.4
[0.8.3]: https://github.com/scylla-ops/scylla-web/compare/v0.8.2...v0.8.3
[0.8.2]: https://github.com/scylla-ops/scylla-web/compare/v0.8.1...v0.8.2
[0.8.1]: https://github.com/scylla-ops/scylla-web/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/scylla-ops/scylla-web/compare/v0.7.7...v0.8.0
[0.7.7]: https://github.com/scylla-ops/scylla-web/compare/v0.7.6...v0.7.7
[0.7.6]: https://github.com/scylla-ops/scylla-web/compare/v0.7.5...v0.7.6
[0.7.5]: https://github.com/scylla-ops/scylla-web/compare/v0.7.4...v0.7.5
[0.7.4]: https://github.com/scylla-ops/scylla-web/compare/v0.7.3...v0.7.4
[0.7.3]: https://github.com/scylla-ops/scylla-web/compare/v0.7.2...v0.7.3
[0.7.2]: https://github.com/scylla-ops/scylla-web/compare/v0.7.1...v0.7.2
[0.7.1]: https://github.com/scylla-ops/scylla-web/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/scylla-ops/scylla-web/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/scylla-ops/scylla-web/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/scylla-ops/scylla-web/releases/tag/v0.5.0
