# Contributing to Scylla Web

Thank you for your interest in Scylla. This page tells you how to set up the project, how we
work with branches, commits and pull requests, and what a change must pass before we merge it.

The rules of the code itself (layers, naming, Svelte, tests, i18n) are in
[`AGENTS.md`](AGENTS.md). Each package and each module also has its own `README.md` (why it is
built that way) and `AGENTS.md` (its public API and its rules). Read them before you change a
module.

## Set up the project

You need:

- [Node.js](https://nodejs.org/) 22 (the version of the CI)
- [pnpm](https://pnpm.io/) 11 — `corepack enable` installs the version of `packageManager` in
  `package.json`
- Optional: `protoc`, the Protocol Buffers compiler (`brew install protobuf`, or
  `protobuf-compiler` on Debian and Ubuntu). Without it, `pnpm gen-proto` downloads one.
- The Scylla backend, for a dev server that does something (see the [README](README.md))

```bash
git clone https://github.com/scylla-ops/scylla-web.git
cd scylla-web
cp .env.example .env
pnpm install
pnpm dev
```

The `.proto` files are in `protos/`, the git submodule `scylla-ops/scylla-protos`: run
`git submodule update --init` after a clone, and move the submodule to a new commit after a
change of the protos. Run all commands from the repository root.

## Branches

- `main` collects the work of the next version. A release is a tag on `main`. There is no
  version branch.
- Start your work from `main`, on a branch named after the type of the change:

  | Prefix | Use |
  |---|---|
  | `feat/` | a new feature |
  | `fix/` | a bug fix |
  | `refactor/` | a change of structure, with no change of behavior |
  | `docs/` | documentation only |
  | `test/` | tests only |
  | `chore/` | tooling, dependencies, CI |

  Example: `fix/workspace-selector-width`.

- Open the pull request against `main`.

## Commits

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<optional scope>): <summary>

<optional body: why the change is necessary>
```

- `type` is one of `feat`, `fix`, `refactor`, `docs`, `test`, `chore`.
- `scope` is the package or the module, when it helps: `fix(pipeline): …`, `refactor(ui): …`.
- Write the summary in the imperative and in lowercase: `fix: resolve the me user id on the
  user settings page`.
- One commit = one logical change. Do not mix a refactor and a fix in one commit.
- Do not commit generated code (`src/generated/`, the compiled `messages.ts` of the catalogs).

## AI tools

You can use AI tools to write code, tests or documentation. The rules are the same as for any
other change:

- **You are the author.** You read, understand and test all of the change before you open the
  pull request. You answer the questions of the review.
- **Only humans are authors and co-authors.** Do not add a `Co-Authored-By` trailer that names
  an AI agent, and do not add a "Generated with …" line to a pull request. Configure your agent
  to not add them. The CI checks it: `pnpm check:authors origin/main..HEAD` runs the same
  check on your branch.
- Runners read [`AGENTS.md`](AGENTS.md) and the `AGENTS.md` of each module. When you change a
  rule or a public API, update these files in the same pull request.

## Pull requests

- **One subject per pull request.** A small pull request gets a fast review.
- **The description** has a `Summary` (what changes and why) and a `Checks` list (the commands
  below and their result). Write it in
  [ASD-STE100](https://www.asd-ste100.org/) (Simplified Technical English): short sentences,
  one instruction per sentence. Issues, comments and `AGENTS.md` files use it too.
- **Show the UI.** For a visible change, add a screenshot or a short recording.
- **Keep the docs current.** A change of a public API, of the routes, of the permissions or of
  the structure of a module updates its `AGENTS.md`, and its `README.md` when the reasoning
  changes.
- **Breaking changes.** Say so in the description when you change what an extension imports
  (`@scylla/ui/*`, `@scylla/core-sdk`, `@scylla/base-sdk`). A host repo must then update.

## Checks

Scylla runs these commands on each pull request that is not a draft, and after each push to `main`.
Run them before you push. All of them must pass with zero warnings, zero failures, zero violations,
zero cycles and zero collisions.

| Command | What it checks |
|---|---|
| `pnpm typecheck` | TypeScript, `.svelte` files included |
| `pnpm test` | The Vitest suite. CI applies the coverage thresholds (`pnpm coverage`) after a merge, not on a pull request |
| `pnpm lint` | ESLint, warnings are errors |
| `pnpm depcruise` | The architecture: layer direction and public APIs |
| `pnpm depcruise:cycles` | No dependency cycle between modules |
| `pnpm i18n:collisions` | No message translated in two different ways |
| `pnpm check:authors <range>` | No AI agent as author, committer or co-author of a commit |

The file `.scylla/pipelines/ci.yaml` has these checks. The project `web` of the workspace Scylla Ops
(app.scylla-ops.com) runs it on its CI runner, and GitHub shows the result as the check `scylla/ci`,
which is required on `main`. If this run is red on `main`, fix or revert the merge first.

## Changelog and releases

[`CHANGELOG.md`](CHANGELOG.md) follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and the versions follow [Semantic Versioning](https://semver.org/). Before 1.0.0, a minor version
(0.8.0) can change what an extension imports, the API or the data in a way that is not
compatible. A patch version (0.7.1, 0.7.2) adds features and fixes that stay compatible: an
extension, a client of the API and the data of the last version keep working. Migrations and
protos of a patch version only add.

- **A pull request adds its entry** under `## [Unreleased]`, when a user or a host repo sees the
  change: `Added`, `Changed`, `Deprecated`, `Removed`, `Fixed` or `Security`. Write
  `**Breaking:**` before an entry that changes what an extension imports.
- **To release a version** (a maintainer does it):
  1. Create the release branch (`release/0.8.0`) from `main`.
  2. Make the release commit on this branch. It sets the version in the 8 `package.json` files
     and in `extensions/scylla-base/src/scylla-base.extension.ts` (the extension manifest). In
     `CHANGELOG.md`, it renames `## [Unreleased]` to `## [0.8.0] - YYYY-MM-DD`, adds an empty
     `## [Unreleased]` above it, and updates the links at the end of the file. Between two
     releases, `main` keeps the version of the last tag.
  3. Open the release pull request from `release/0.8.0` to `main`. Merge it with a merge
     commit, not a squash, so that the release commit stays on `main`. Then delete the release
     branch.
  4. Tag the release commit: `git tag -a v0.8.0 <release commit> -m "Scylla Web v0.8.0"`. Tags
     start with a lowercase `v`. A tag cannot move and cannot be deleted: make sure that it is
     on the release commit before you push it.
  5. Create the GitHub Release from the tag. Its text is the section of the version in
     `CHANGELOG.md`.

## Code conventions, in short

The full rules are in [`AGENTS.md`](AGENTS.md). The ones that a review asks for most often:

- **Architecture.** A module is reached only through its `index.ts`. Dependencies point down:
  `shell → features → platform → shared` in scylla-base, `presentation → domain ←
  infrastructure` in a feature.
- **Svelte 5, runes only.** Server state lives in TanStack Query, never in a store. Use
  `$derived` before `$effect`. Logic goes in a ViewModel (`*.state.svelte.ts`), not in a
  `.svelte` file.
- **Files.** kebab-case for files and folders, PascalCase for Svelte components. A component
  with a test, a private sub-component or a file of its own gets a folder named after it.
- **Imports.** In scylla-base, use the `@base/`, `@platform/` and `@shared/` aliases above one
  level of `../`.
- **i18n.** Every text goes in a `*.messages.ts` with `` msg`…` ``, never in a `.svelte` file.
  Give the French translation too (`locales/fr/messages.po`), with straight apostrophes (`'`).
  Run `pnpm extract` and `pnpm compile`.
- **Tests.** Query by role and accessible name. Inject fake repositories through the DI registry.
  No snapshots. Name a test after the rule it pins.
- **Comments.** Few and short, only where the code cannot speak for itself.
- **Formatting.** Prettier: single quotes, semicolons, 2 spaces, trailing commas, 100 columns.

## Report a bug or ask for a feature

Open an issue. For a bug, give the steps to reproduce it, what you expected, what happened, and
your browser. For a feature, tell the problem it solves before the solution.
