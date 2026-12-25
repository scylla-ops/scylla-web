# End-to-end tests

A real browser (Playwright) against a real CE server, its Postgres, SpiceDB and Mailpit. Vitest
never runs them: the specs end in `.e2e.ts`.

## The server

From `ce/` of the backend, with the dev keys of its `.env`:

```bash
just db-up && just schema
pnpm --dir <scylla-web> exec vite build          # the app goes to <scylla-web>/dist
SCYLLA_WEB_DIR=<scylla-web>/dist SCYLLA_SIGN_UP_MODE=open cargo run -p scylla-ce -- serve
```

The server serves the app itself, on its own origin: the session cookie and its refresh work
with no CORS setting.

## The run

```bash
SCYLLA_RUNNER_BIN=<backend>/ce/target/debug/scylla-runner pnpm e2e
```

| Variable             | Default                  |                                                                  |
| -------------------- | ------------------------ | ---------------------------------------------------------------- |
| `SCYLLA_E2E_URL`     | `http://127.0.0.1:3000`  | the CE server                                                    |
| `SCYLLA_E2E_MAILPIT` | `http://127.0.0.1:51080` | the API of Mailpit (`docker-compose.yml` of the backend)         |
| `SCYLLA_RUNNER_BIN`   | none                     | the `scylla-runner` binary; without it, the runner spec is skipped |

Each spec makes its own users, so a run needs no reset of the database.

## The specs

- `account.e2e.ts`: the sign-up with the link of the mail, the session after a reload, a wrong
  password and the sign-out. After the confirmation of the account, the sign-in page has the address
  and needs the password only, and the address is in no URL, history state, storage or cookie. "Not
  you?" empties the form. A used link gives no address and offers a new link.
- `focus-rings.e2e.ts`: no container cuts a focus ring, a border or a shadow, at 1280 and 375 px:
  the rail closed and open, the dialog "Add a widget", and the two screens of "Add an app". The
  measure is `clippedParts` of `clipped.ts`; it counts the outline of the browser, on a control
  with no ring class, as 3 px at least. Real Tab keys scroll the grid of the glyphs (Icon
  tab) of "Add an app" down and up, and `clippedWhileKeying` measures each glyph that they bring
  into view. It also counts the keys that give the focus to a glyph: a run where Tab does not go
  into the grid fails. Tab and Shift+Tab go round "Add a widget" too: at 375 px, its list moves
  for a chip that is partly in view, and does not move for a click or a focus from a script. With
  the motion on, the second screen of "Add an app" keeps its box at each frame while it slides
  back. A last test goes with the keyboard to the last controls of small windows: the versions of
  the release notes, the sidebar of the dashboard, the pages of a new project, the toolbar of the
  projects. Another test measures the table of the roles on a phone in French, where the "+N" of
  the permissions is alone in its line, then reads the card of each "+N" in a window of 420 px: it
  is whole, 8 px from the edges. One folds a group of projects and measures its line of chips at
  1280 and 375 px. One makes a pipeline, a trigger and a secret, and measures their rows and the
  one of a member, at 1280 px (tables) and 375 px (cards, and a frame that scrolls to the side):
  the copy button, the main action and the menu button. One test measures a bare button in a page
  of its own: the outline of the browser is cut with 2 px of room, and whole with 4 px. Run it
  alone with `pnpm e2e focus-rings`.
- `search-placeholders.e2e.ts`: the placeholder of the search fields of Projects, the Library, the
  Marketplace (with a false empty list), the sidebar of the dashboard and "Add a widget" fits its
  field, in English and in French, at 1280 and 375 px. `scrollWidth` does not count a placeholder:
  the spec puts the text in the field as a value for the time of the measure.
- `page-width.e2e.ts`: no page scrolls to the side on a phone. The spec opens each main page of a
  workspace whose names are one long word, at 375 and 320 px, in the two languages, and reads the
  width of the scroll area of the shell and of the document. The message names the parts that go
  out the most. The account is no administrator: the pages of the administration get false answers
  (`false-answers.ts`).
- `long-words.e2e.ts`: a name of 50 letters with no space stays inside the dialogs of the features,
  at 1280 and 375 px: the workspace, its members and their roles, a secret, an app, a role, and a
  fragment (save, publish, use in a pipeline). The spec makes a workspace where each name is one
  long word, with a second person who accepts an invitation. The measure reads the two edges of
  each part of the dialog, and each box that scrolls to the side or that cuts with no ellipsis.
  "Add to library" of a package and the run of a pipeline with a repository use false answers
  (`false-answers.ts`): a local server has no marketplace and no Git account. The list of the
  branches must stay in the window.
