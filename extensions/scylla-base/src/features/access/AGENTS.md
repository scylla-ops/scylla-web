# `features/access` — agent guide

The fixed roles of the server and the permissions of the caller.

**Layer** `features/` · **id** `access` · **DI keys** `accessRepository`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts`.
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## What it does

- `syncMyPermissions(workspaceId, projectId)` fills the store of `@platform/authz`: one
  `AccessService.CheckPermissions` call each for the platform, the active workspace and the
  active project. `domain/structs/permission-map.struct.ts` maps each `Permission` of the UI to
  the permission names of the server, for each kind of object. A name that the definition of a
  kind does not have is refused by the server: keep each list exact. A name that a supported older
  server does not know goes in `NAMES_SINCE_0_9` of `default-access.repository.ts`: after the
  refusal, the repository asks again without it. If not, the user loses each permission there.
- Only the last read writes the store, and it writes the workspace and the project that it read for.
  A failure that can pass keeps the permissions of the same person on the same objects (`kept`); any
  other failure empties them (`none`). After a role change with one of the two, a warning toast says
  that the change is saved and that the permissions did not refresh. After a failure that can pass,
  the app reads again by itself: after 2 s, then twice the delay each time, 60 s at most, while the
  person and the objects stay the same. A change of page also reads again after a failed read.
- One `CheckPermissions` call takes at most 50 names, and a test checks `namesFor` of each kind.
  A new `Permission` asks one name for each cell of the catalog of the server: a cell gives all
  its routes.
- `accessQueries.myScope(object)` gives what the caller can do on any object, active or not. It
  does not change the store of `@platform/authz`: give its result to `canAccess`.
- `accessQueries.list(object)` lists the roles on an object (`ListAccess`); `accessMutations`
  give and take back a role (`Grant`, `Revoke`).
- `grant` and `revoke` write the change in the lists of members of the cache (`members` and
  `memberAccess`), then read them again: when this refresh fails, the lists still show the change.
  The rules are `withGrantedRole` and `withRevokedRole` (`member.entity.ts`). `grant` needs `known`
  (the key and the name of the role, the name of the scope), else it writes nothing. The `sources`
  of `memberAccess` wait for the server. They also write it in the list of the roles on the object
  (`withGrantedEntry` and `withRevokedEntry`, `access-entry.entity.ts`).
- The roles are fixed (`fixed-role.struct.ts`): there is no roles editor.

Every export is framework-free: no page, no component.
