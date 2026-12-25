# `features/invitation` — agent guide

The invitations to a workspace, by email (`scylla.workspaces.v1.InvitationService`).

**Layer** `features/` · **id** `invitation` · **DI keys** `invitationRepository`

## Import rules

- May import: `@platform/*` barrels, `@shared/*`, other features' `index.ts`.
- Must never import: `shell/`, `@scylla/core`, another feature's internals.
- Outside code reaches this module **only** through `index.ts`.

## What it does

- `InviteDialog` sends an invitation with a fixed role of the workspace; `PendingInvitations`
  lists the open ones, with resend (a cooldown: `RESEND_TOO_SOON`) and revoke. Each row shows who
  sent it: the avatar of the members list (`accessQueries.members`, from the cache of the page).
  The actions of a row are Send again and a menu with Revoke (`RowActions`); a confirmation that
  names the address comes before the revoke.
  With no open invitation, the card shows an empty state. Its "Invite by email" action is the
  `onInvite` prop: the page gives the opening of its own dialog. The card never opens a dialog
  itself, because a host can change the add action of the page. The members page of
  `membership` loads both with `loadInviteDialog` and `loadPendingInvitations`.
- The public page `accept-invitation` reads the token of the mail link from the fragment.
  Signed in: `AcceptInvitation`, then the workspace opens. Signed out: a link to the sign-in page
  that comes back here, and a link to the sign-up page with the invitation. Each link keeps the
  origin of a sign-up (`?from=…`, `withSignUpSource` of `login`). The sign-up of a new
  account accepts the invitation itself, then comes here with `signed-up`: the page opens the
  workspace that the person joined (`openInvitedWorkspace`), or says that the link is not valid when
  the workspaces of the account do not tell which one. It uses the frame of
  the public pages, `@shared/presentation/ui/layout/AuthLayout/AuthLayout.svelte`.
