# Onboarding

> [Scylla frontend](../../../../../README.md) › `features/` › **onboarding** ·
> [agent guide](./AGENTS.md) · [architecture](../../../../../docs/architecture.md)

A new user lands on the projects page. The welcome dialog first shows what Scylla is for, in 3
use cases: run the tests at each push, build and push a Docker image, deploy an app. A tester could
not see in which project a CI/CD service helps: these cases answer it, and "New pipeline" gives
each one as a starter. Then the dialog shows what Scylla does in 4 key features, and offers a
guided tour. The tours take the user to a first green run: connect a
runner, create a project and a pipeline, run it, open the job. Other tours cover triggers, secrets,
roles and members. The design is the "Onboarding · tutoriel" page of the Scylla Figma file.

## The shape of the tours

One long tour of 19 steps was too long: users skipped it. Each tour now has 6 steps or fewer and
does one job. "Connect a runner" is recommended first, because nothing runs without a runner.
"Help & tours", in the user menu, opens a page that starts any tour again at any time.

A card with a spotlight points at one element; a thin dotted line joins them. The user does the
real action (a click, a form) and the tour follows: there is no fake data and no shortcut. When
the action is a click on a button, the card repeats that button, so the next move is always in the
same corner of the card. Steps that only explain something have a Next button. "Skip" asks for a
confirmation, and it is the only way out of a step that lives in a dialog: if the dialog can close,
the tour loses what the user just created. A dialog at the end of each tour shows the tours that are done and offers the next.

## Why anchors and not selectors

The tour reads the page through `data-tour` / `data-part` attributes on the real elements, and
through the mutation cache for the writes whose result it needs (the new project to point at, the
pipeline it runs). A CSS class changes with the design; an attribute says "the tour depends on
this".

## Why a repository for a flag

The tour progress lives in `localStorage`, per user, and `platform/user-state` keeps it on the
server, so a new device does not show the welcome again. It is behind `OnboardingRepository`, so
the presentation does not know where the status comes from.

## Why the release notes are a page

The "What's new" dialog once held every version of the line in tabs that played by themselves.
It grew with each version, and a person could not search it, filter it or send a link to one
version. The release notes are now a page of the help section, `Help › Release notes`: every
version from the newest, the highlights as cards with a link that tries the feature, the details
by area with a badge (New, Improved, Fixed), a filter by kind, a search that underlines its words
as the command bar does, an index that follows the scroll, and a link to each version. The dialog
stays, short: the highlights of one version and a link to the page. At launch it is the announced
version, so a minor version that follows closely does not hide the announcement; opened again, it
is the latest one. The design is the page
"Notes de version · page 0.7" of the Scylla Figma file.

The notes are data in the build, not a service: they change with the code of a version, in the
same review, and a page with no backend call opens at once and needs no permission.

## Related modules

- [shell](../../shell/README.md) — mounts the tour after the release announcement. Its user menu
  opens the help page, and the dialog of the latest version, which reads the notes from here.
- [apps](../apps/README.md), [project](../project/README.md), [pipeline](../pipeline/README.md),
  [jobs](../jobs/README.md), [triggers](../triggers/README.md), [secret](../secret/README.md),
  roles, [membership](../membership/README.md) — the pages the tours point
  at.
