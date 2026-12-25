# Login

> [Scylla frontend](../../../../../README.md) › `features/` › **login** ·
> [agent guide](./AGENTS.md) · [architecture](../../../../../docs/architecture.md)

The pages that come before a session, and the session itself: sign-in, sign-out, and the
password reset by link.

## The session, end to end

Signing in touches three modules, and it helps to see the whole path at once:

1. `LoginForm` collects an identifier (an email or a username) and a password, and calls
   `LoginState.submit`.
2. `LoginState` runs the mutation against `LoginRepository.login()`.
3. `DefaultLoginRepository` calls the backend and, on success, calls `openSession(token, userId)`,
   which writes them into `localStorage`.
4. Every later request picks the token up: the transport in
   [platform/grpc](../../platform/grpc/README.md) reads `localStorage.token` and attaches
   `Authorization: Bearer …` to each call.
5. `AuthGuard` in [shell](../../shell/README.md) reads the same key to decide whether a protected
   route renders or redirects back to `/login`.

Notice that `login` returns `Promise<void>`. The token deliberately never travels
back up through the domain — the repository persists it as a side effect, and everything
downstream reads it from one place. The upside is that no component ever holds a credential; the
cost is that the `localStorage` key is a contract shared by three modules, so changing it means
changing all three together.

Signing out is the reverse, and it is here for the same reason: `closeSession` removes both
keys, and `signOut` also clears the context store and loads `/login` again. The menu of the shell
and the deletion of the own account in [user](../user/README.md) both call `signOut`, so no
second place knows the keys.

Permissions are **not** loaded here. A freshly signed-in user has an empty permission store
until [roles](../roles/README.md)'s `syncMyPermissions` fills it — that call needs a repository
and a session, so it happens inside the authenticated shell rather than at sign-in.

## The password reset

A user who forgot the password asks for a link on `/forgot-password`. The server answers the
same way whether an account uses the email or not, so the page cannot tell an attacker which
emails exist; it tells only how the server delivers its links: by mail, or in its log, where an
administrator finds the link and passes it on.

The link opens `/reset-password` with the token in the URL fragment. A fragment never goes to
the server in a request, and the page removes it from the address bar as soon as it reads it.
A link that is unknown, used or expired gives one message, with a way to ask for a new link: the
server does not say which case it is, and the page does not guess.

## Back to the page after the sign-in

A page that needs a session can send a signed-out user to `loginPath(returnTo)`. After the
sign-in, the login page goes back to that path. The path goes in the fragment of the login URL,
because it can hold a token (an invitation link, for example): a fragment never goes to the
server or into a `Referer`. The login page accepts only a path of this app, so a crafted link
cannot send the user to another site after the sign-in.

## Which button of the site brought the person

The operator wants to know which pages of the public site bring new accounts. Each button of the site
adds its name to its link, `/sign-up?from=home-hero`, and the server keeps this name with the account.
The name stays in the address of the page, from one public page to the next. It is the only place that
survives a reload with no cookie and no storage, so the app follows nobody and needs no consent. A
wrong name is ignored: it must never stop a sign-up. A sign-in does not send it, because it makes no
new account. The sign-up page also offers the identity providers, so a person who comes from the site
does not need the sign-in page to use GitHub.

## A refused sign-in

The page gives the same answer for each account: the message, the next step of a new account, and a
button that sends a new link. The server does not say more, and the page does not guess. The answer is
under "Sign in", where the person looks after the click, and nothing above it moves.

## Letting another extension change this page

A SaaS build wants its own flavour of the sign-in page: "Email" instead of "Email or username",
a link to its own `/register`. Forking the page would mean every later fix to `Login.page.svelte`
has to land twice. Instead, `presentation/login.points.ts` opens a handful of **extension
points** — a zone below the form, the page's texts, the credentials form's fields — as plain
typed values, exported from this feature's barrel like everything else public here. Another
extension imports them from `@scylla/base-sdk` and changes them with a **widget injection**,
declared on its own `@Extension`, not on a module of its own (what it changes belongs to no
module it owns). An extension that changes the label of the identifier also changes its
placeholder and the description of the page: all three name what the field takes.
`openSession` exists for the same reason, one level down: a sign-up flow needs
to open a session exactly the way sign-in does, without a second place that knows the
`localStorage` keys. See [`@scylla/core-sdk`](../../../../../sdks/core-sdk/README.md) for the full mechanism, and
`AGENTS.md`'s "Extension points" for the exact points this page opens.

## Why it is a module at all

The composition root should not know how authentication works. It should only know that
*some* module claims the public routes. `LoginModule` declares them under the `public` mount,
which grafts them outside the auth guard, and the router is derived from that. The password
reset grew here without a change to the shell; an SSO flow or a second factor would too.

## Structure

The domain is small: the repository and one struct, `PasswordResetDelivery`, which
[user](../user/README.md) reads too (an administrator sends a reset link from there). Its only
mapper turns the proto enum into that struct. The public pages share one frame with the page of
an [invitation](../invitation/README.md): `AuthLayout`, in [shared](../../shared/README.md). It
has a panel with the Scylla mark, then a centered column with the logo, the title and the content,
and a place below the content for the zone of the sign-in page. On a small screen the panel is not
shown, and the logo in the column stays.

## Related modules

- [platform/grpc](../../platform/grpc/README.md) — reads the token on every request.
- [shell](../../shell/README.md) — `AuthGuard` and the public/protected route split.
- [roles](../roles/README.md) — loads the user's effective permissions after sign-in.
- [user](../user/README.md) — the account behind the credentials.
