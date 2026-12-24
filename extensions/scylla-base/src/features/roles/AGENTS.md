# `features/roles` — agent guide

The catalog of the permissions, the built-in roles, and the custom roles.

**Layer** `features/` · **id** `roles` · **DI keys** `roleRepository`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts`.
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## What it does

- `Instance › Roles`: the list, a new role, a custom role in the editor, a built-in role in read-only mode.
- `<workspace> › Access › Roles`: the custom roles of the workspace, the roles from the instance, a new role and the editor. A reader with no `create_role` sees a text that says who can give the access.
- The two lists share `RoleRow` and `RolesTableHeader`. A row shows the level tile (`LevelTile`, colours and icons in `presenters/role-level.presenter.ts`), the type, and `RolePermissions`: one chip per resource on one line, and a "+N" pill with a hover card for the chips that do not fit. The line and its box clip: their `-m-1 p-1` is the room of the focus ring of the pill, and `fitChips` does not count this padding in the width. The card is at most as high as its room in the window: its list is cut with a fade (`markCut`), and its title and its last line always show. `presenters/role-permissions.presenter.ts` makes the chips. A click on the Role header sorts each section by name: A → Z, Z → A, then the order of the server. The sort is component state.
- A row is 56 px high, as each list row: the name on one line (`truncate`, the whole name in its `title`), then the level and the description on one line (`TruncatedText`: the whole text in its tooltip). The skeletons draw their rows with `ROLE_SKELETON_ROW_PX` (`components/roles-table.ts`).
- The table has a fixed layout (`table-fixed`): the header sets the widths. Role takes 37 %, Holders 216 px, the chevron 32 px, and Permissions the rest. Thus the table fits the column of the administration (`PageFrame width="column"`, 896 px) with no horizontal scroll, and the chips of `RolePermissions` fit the width of their column. In a box under 800 px (`ROLE_CARDS_BELOW_PX`), each role is a card (`RoleRow` with `asCard`): the whole card opens the role, and its name shows whole. The loading cards have the height `ROLE_SKELETON_CARD_PX`: a change of a card changes it.
- The Holders column (`HolderStack/`) shows the first three actors of a role as a stack of `IdentityAvatar` (24 px), a "+N" pill, and the count. `presenters/holder-stack.presenter.ts` shows an actor once, also when it holds the role on several projects. Each row with holders reads `ListRoleHolders` (the same query as the card "About this role"), only when `canSeeRoleHolders(workspaceId)` is true: else the row shows the count only.
- The whole cell is the trigger of a hover card (`HolderCard`, on `HoverCard` of `@scylla/ui`), in the style of the "+N" card of the permissions. `presenters/holder-card.presenter.ts` makes it from the same holders, with no other request: the count of each kind (people, runners, apps), at most six rows in the order of the stack, and "+N more" for the other actors and the grants that the server did not send. A row shows `Identity format="cell"` and the widest scope of the actor: the instance, the workspace (a grant there covers its projects), one project, or "N projects". In a workspace, each row and "See all members" go to Access › Members. In the instance list, a person goes to Users, and an app has no link (its page is in its workspace). A reader with no `canSeePeople(workspaceId)` gets the card with no link. The card has no "You" badge: `features/user` imports this module, so this module cannot read the session user (`userQueries.me`).
- The stack, the card and "About this role" show the photo or the initials color of a person and the icon of an app (`holderProfile`: the `avatar` and the `icon` of `ListRoleHolders`). The avatar of the reader is solid: `sessionUserId()` of `roles.queries.ts` reads the `userId` of the session.
- The editor (`RoleEditor`) keeps the level, the holder, the permissions and the last copy in `role-draft.state.svelte.ts`. `LevelChoice` shows the levels as cards with the level tile. `CopyFromRole` is the "Copy from a role" menu: the empty role, then the roles that `presenters/role-copy.presenter.ts` gives, grouped by level. A copy takes the level, the holder and the permissions of the source. "Undo" puts back the draft from before the last copy.
- `components/PermissionTable/` shows one tab for each level that the role covers (`levelTabs` in `presenters/permission-table.presenter.ts`). Thus a workspace role has no Instance tab. Only the active tab has a table. The box in the header selects or clears the whole tab, the box of a row selects or clears the row, and an action header selects or clears its column. A box is mixed (`aria-checked="mixed"`) when only a part is selected. These boxes count only the cells that the user can change: a cell that is always on or locked does not change.
- A save and a delete use `mutateAsync`: the list reloads first and can unmount the page, and a callback of `mutate` then does not run. A delete first removes the queries of the role (`removeQueriesOfRole`): its page is still open while the list reloads, and the server refuses each read of a deleted role. The buttons go off at the click and come back only after a refusal: after a success the page stays for its exit, and a second click would send again.
- A delete of a role with holders moves them first (`DeleteRole` with `move_to`). The dialog shows at most four holders (`holderStack`), or three and "+N more", in two columns: `holderCount` gives the rows before the names load, and the list does not scroll. An old count can give too few rows: the box clips the names. A save of a role with holders shows the change first.
- `ListHeldPermissions` locks a cell of the editor and a role in a select. The server checks again.
- The card "About this role" of a read-only role lists the first five holders (`ListRoleHolders`) with `Identity format="cell"`. `identityKindOf(holder)` reads `actorKind` and `runner`, so the reader sees if a holder is a person, a runner or another app.
- `presentation/roles.commands.ts`: "Create role...", for the search bar, one command per level.
- `changeInstanceRoles`: `Grant` and `Revoke` on the platform, for the dialog of the users page.

## Rules

- The server owns the catalog. `ListPermissionCatalog` gives the areas, the actions and `depends_on`. Do not write a list of permissions here. A label comes from `areaLabels`, and an unknown area shows its id.
- Each area of the server has a title and a hint in `areaLabels`, in English and in French. `messages/__test__/area-labels.test.ts` has the list of the areas of the server, and fails when an area has no label. When the server adds an area, add it to this list and give it its label.
- A table of the permissions shows the six columns of `ACTIONS`, and each other action that an area of the tab has (`tableActions` in `presenters/permission-table.presenter.ts`), in the order of `ACTION_ORDER`. Thus only the Project tab has the Approve column (`jobs.approve`). An unknown action shows its id.
- `cellLabels` gives the full name of a permission that its area and its action do not name well (`jobs.approve` is "Approve fork runs"). Its hint shows on the hover of the cell, before what the cell needs.
- The holders and the owner of a role do not change after the creation. The level changes only while the role has no holder, and the server checks it again (`ROLE_IN_USE`). A change of the level fits the permissions to the new level.
- The table fits the page at 1280 px with no horizontal scroll. In a box under 560 px (`PERMISSION_CARDS_BELOW_PX`, also exported for the access of a member), it is a list: one block for each area, with its actions under it.
- `PermissionTable` with no `onChange` is the read-only table.
- A bulk select or clear uses `checkPermissions` and `uncheckPermissions` (`catalog.struct.ts`). They apply `togglePermission` to each cell, so the result is the same as one click on each cell, with the `depends_on` rules.
- `depends_on` can name a permission of another area, and a dependency can have its own dependencies. `togglePermission` follows them all, as the server does. A cell tells on hover what a click on it also checks (`cellTitle` in `presenters/permission-table.presenter.ts`).
- In a role of the platform, a permission of a workspace or of a project also needs `workspaces.view` (`needsOf` in `catalog.struct.ts`), because the server adds it: the holder must find the workspaces where it acts. The cell tells it on hover, `togglePermission` checks it, and `fitToRole` adds it when the level becomes the platform.
- The holders of an instance role need `MANAGE_ROLES`: on the instance, `list_role_holders` comes with `create_role`, not with `list_roles`. "See members" shows only when the user can open the page of the people (`canSeePeople`).
- With no catalog (`failure` and `areas` of `PermissionTable`), the table box shows a skeleton or a compact error with a retry, and the page gives no count: "N of 0" is false. The editor locks Save with the reason, and `role-draft.state.svelte.ts` keeps the permissions as they are until the catalog comes: to fit them to an empty catalog removes them all.
- A built-in role does not change, so it never opens in the editor.
- The server refuses an unknown role with `PERMISSION_DENIED`, as a role that the reader cannot see: `RoleDetail` has one text for the two. Another failure shows its reason.
- New strings go in `messages/roles.messages.ts`.

## Before done

`pnpm typecheck && pnpm lint && pnpm depcruise && pnpm depcruise:cycles && pnpm i18n:collisions`
New strings: `pnpm extract && pnpm compile`.
