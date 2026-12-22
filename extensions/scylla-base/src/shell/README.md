# Shell (scylla-base)

> [Scylla frontend](../../../../README.md) › `extensions/scylla-base` › `shell/` ·
> [agent guide](./AGENTS.md) · [architecture](../../../../docs/architecture.md)

What turns the core's generic frame into Scylla: the list of feature modules, and one module,
`ShellModule`, that declares everything around the pages — the mounts, the sidebar sections,
the workspace selector, the user menu, the release announcement, the access policy and the
error policy.

The frame itself (the sidebar, the top bar, the breadcrumbs) is drawn by
[`@scylla/core`](../../../../packages/core/README.md). This folder only fills it.

## One list, and one module for the frame

`modules.ts` holds the feature modules, in the order of the sidebar. The extension
(`scylla-base.extension.ts`) is `ShellModule` plus that list. From it the core derives the
router, the sidebar and the DI registry: there is no second list to keep in sync.

The list imports each `<feature>.module.ts` **by path**, never the feature's `index.ts`.
Barrels re-export UI, and importing one here would drag every page into the initial chunk. It
is the only deep import into a feature, and dependency-cruiser enforces that no one else does it.

## The mounts: the skeleton, not the pages

`ShellModule` declares the places where the features graft their routes, and what each brings:

```
public         /                                  ← /login, outside the shell
app            /  AppLayout, in the core's shell   ← token or redirect; an workspace or the welcome screen
personal       /  PersonalLayout, no shell         ← token or redirect; no workspace needed (/account)
workspace   /:workspaceSlug                 → sync the org into context
project        /:workspaceSlug/projects/:id    → clean stale context, "Project" crumb
```

The `personal` mount exists for a user who has no workspace: an account that an
administrator made with no grant, or a new sign-up. The `app` mount would show this user only
the welcome screen, so the account page (password, sessions, deletion) is also in `personal`,
and the welcome screen links to it, beside "Sign out", in one line under its card. Neither
screen has a bar: the account page without an workspace has the frame of the sign-in pages.
The welcome screen offers the create form only to a user who may create an workspace; the
others read that an administrator must add them.

It owns two pages of its own: `/` sends you to your workspace, and `/:workspaceSlug`
redirects to its dashboard. Everything else is a feature's page. Adding a page means editing
one feature's declaration; `ShellModule` changes only for a new mount or a new shell part.

## Context follows the URL

Three small wrappers keep the [context store](../platform/context/README.md) honest:

- **`WorkspaceRedirectWrapper`** — landing on `/` sends you to your workspace (the one you
  last used, or your first).
- **`WorkspaceSyncWrapper`** — resolves the `:workspaceSlug` in the URL to a real
  workspace and writes it into the store.
- **`ContextCleanerWrapper`** — clears project and pipeline context when it goes stale, and
  redirects out if the `:projectId` in the URL is not a project you have.

They all sync in one direction: **URL → store**. The URL is the source of truth. That is what
makes a pasted link work, and why no wrapper syncs the other way.

## What Scylla gives the core's frame

- The two **sidebar sections**, `workspace` (with the workspace selector in its header)
  and `system`. The links themselves are declared by the features, on their routes.
- The **access policy**: `can` and `RequirePermission` from [authz](../platform/authz/README.md).
  The core calls them for every page that declares a `permission`, and for every link.
- The **parameters** the core cannot know: the slug of the active workspace for the links,
  the names of the workspace, project and pipeline for the crumbs.
- The **user menu**, the **"New" badge** and the **release dialog**: the highlights of the
  announced version of `RELEASE_NOTES` at launch, and of the latest version when a person opens
  the dialog again ([onboarding](../features/onboarding/README.md)).
- The **error policy**: every query and mutation error goes to `reportQueryError`. An
  `UNAUTHENTICATED` response, or a query that cannot reach the control plane, clears the token
  and sends the user to `/login`; a mutation refused because the item changed since it was read
  (`ABORTED`) is told as a conflict, and every query is invalidated so that the screen shows what
  the server has, without erasing what the user typed; anything else is a toast. After an `UNAUTHENTICATED`, the sign-in brings the
  user back to the page where the session stopped. **Do not add your own `onError` toast to a
  mutation.**

## Related modules

- [`@scylla/core`](../../../../packages/core/README.md) — the frame, the router and the loader.
- [platform/context](../platform/context/README.md) — the store the wrappers write to.
- [platform/authz](../platform/authz/README.md) — the access policy.
