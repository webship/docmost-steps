<p align="center"><img src="https://raw.githubusercontent.com/webship/docmost-steps/2.0.x/assets/logo.png" alt="Docmost logo" width="120"></p>

# docmost-steps

[![Test](https://github.com/webship/docmost-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/docmost-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/docmost-steps) · [GitHub](https://github.com/webship/docmost-steps) · [Issues](https://github.com/webship/docmost-steps/issues) · [Changelog](https://github.com/webship/docmost-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing Docmost (0.98), the open-source wiki and documentation app, with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. The pack covers what a person does in the app:

- **the setup and the session**: the setup form of a new instance, the sign-in and its refusal, who is signed in (the
  account menu), signing out, the notices and the field errors of the forms;
- **spaces**: the list of spaces, opening one, making one, its members and their roles, the trash of spaces;
- **pages**: the page tree, making pages and sub-pages, the title and the content (paragraphs, headings, lists) typed as
  a person types, what the app has stored, the breadcrumb, favourites, the page history, moving a page to another
  space, the trash of a space (restore, delete for good);
- **comments**: adding, replying, resolving, reopening and deleting them;
- **sharing**: sharing a page to the web, its public link seen by a visitor, and stopping;
- **people**: the members of the workspace and their roles, invitations, groups and their members;
- **search and preferences**: the search dialog, an account's switches and its colour theme.

Each step waits for what a person waits for: the editor to take typing (it shows a page read-only until its live copy
is in step with the server), the page tree to show a new title, a dialog to close, a notice, the app's own count of
search results. No step waits on the clock.

No step phrase names the system: a scenario reads `When I create the page "Meeting notes"` and
`Then the page tree should show "Meeting notes"`.

Docmost's core is under the AGPL-3.0; its `ee` folders are under its own enterprise licence. The pack uses only the
community features of the official image, with no licence key and telemetry off, and holds none of the app's code.

CI builds the site with [DDEV](https://ddev.com) on the runner, runs the setup of the new instance, then runs the whole
suite against it twice on every push and pull request (Node.js 24 and 26), checks after each run that the site holds
what it held before, then runs the assertions that must fail. See [The test site](#the-test-site) and
[`.github/workflows/test.yml`](.github/workflows/test.yml).

## Logging in first

Most scenarios start by signing in, so these are the steps to know first:

| Step | What it does |
| --- | --- |
| `Given I log in as "member"` | Signs in as an account of the users registry, by its handle, through the sign-in page; the account menu proves it |
| `Given I am logged in as "administrator"` | The same, as the first step of a scenario; an account this run signed in already starts from its session (`wiki.reuseSessions`) |
| `When I try to log in with the email "…" and the password "…"` | Sends the sign-in form and asserts nothing: for scenarios about the sign-in itself |
| `Then the login should be refused with "Email or password does not match"` | The notice of the sign-in page, which stays on the form |
| `Then I should be logged in as "member"` / `Then I should be logged in` / `should not be logged in` | The account menu names the account's email address |
| `When I log out` | The account menu, then "Logout"; the sign-in form shows |
| `When I set up the workspace "Webship Wiki" as "administrator"` | The setup form of a new instance: the workspace and its owner |

```gherkin
Scenario: A member signs in and out
  Given I log in as "member"
  Then I should be logged in as "member"
  When I log out
  Then I should not be logged in
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, and Node.js 24 or later with npm. The site runs in one
DDEV project of four containers (nginx, the app, its PostgreSQL and Redis), each capped at 1 GB; about 500 MB in use.

**1. The site.** Either way makes the same site: Docmost 0.98.2, the test content of [The test site](#the-test-site),
and the accounts `administrator` and `member`.

The pack's own build script (the one CI runs) makes it in a DDEV project; its accounts have the password
`dD.123123ddd`:

```bash
git clone https://github.com/webship/docmost-steps.git
SITE_DIR="$PWD/wiki-site" docmost-steps/.github/scripts/build-ddev-site.sh
```

The site answers at `https://docmoststeps.ddev.site`. To walk the setup yourself, build with `FIRST_RUN=1` (no
workspace yet), run `CUCUMBER_TAGS=@first-run npx cucumber-js`, then `ACCOUNTS_ONLY=1` with the same `SITE_DIR` adds
the rest.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for this
app builds the same site in a sites folder and wires this pack into the testing setup of the site. Its accounts are
the same two, with the workspace's shared password. A new workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-docmost --with-needs
bash core/scripts/plugins.sh --activate docmost --with-needs
bash core/scripts/plugins.sh --install docmost
bash dev/cmd-docmost-project.sh docmostsite --install --add-users
bash dev/cmd-tools-testing.sh docmostsite --run
```

That site answers at `https://docmostsite.ddev.site`.

**2. A test project.**

```bash
mkdir wiki-tests && cd wiki-tests
npm init -y
npm install --save-dev webship-js @webship-js/docmost-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the pack's step definitions after webship-js's own, and give the world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/docmost-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail and not @first-run',
worldParameters: {
  // The browser logs "Failed to load resource ... status of N" for a wrong password (401), a page an account may not
  // open (403) and a thing that is gone (404).
  javascript: { mode: 'warn', levels: ['error'], ignore: 'status of (400|401|403|404)|WebSocket' },
  launchUrl: process.env.LAUNCH_URL || 'https://docmoststeps.ddev.site',
  // By handle; the username is the email address the sign-in page asks for, the name the one the app shows
  // (WEBSHIP_USER_<HANDLE>_USERNAME and _PASSWORD replace them).
  users: {
    administrator: { username: 'administrator@example.com', password: 'dD.123123ddd', name: 'administrator' },
    member: { username: 'member@example.com', password: 'dD.123123ddd', name: 'member' },
  },
  // The waits of the pack's steps, in milliseconds: an element about to be used, what a step waits to see after an
  // action, a page to load. WEBSHIP_WAIT_LOOKUP, WEBSHIP_WAIT_STEP and WEBSHIP_WAIT_PAGE win.
  timeouts: { lookup: 5000, step: 15000, page: 30000 },
  // Whether a scenario of an account this run signed in already starts from that session (the app allows ten
  // sign-ins a minute); the seconds between two reads of the app's API by a step that waits for the app's own
  // schedule (a page's history, the stored content).
  wiki: { reuseSessions: true, pollEvery: 3 },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/docmost-steps/tests/features/`) into your `tests/features/`, or write one:

```gherkin
Feature: The handbook
  Scenario: The first page of the handbook
    Given I am logged in as "member"
    And I open the space "Handbook"
    When I open the page "Getting started"
    Then the page content should show "Welcome to the handbook."
```

**5. Run.** Set `LAUNCH_URL` to the site's address (the default is the build script's), and run:

```bash
LAUNCH_URL=https://docmoststeps.ddev.site npx cucumber-js
LAUNCH_URL=https://docmostsite.ddev.site npx cucumber-js        # the Workspace's site
npx cucumber-js tests/features/pages.feature                   # one feature
```

## Install

```bash
npm install --save-dev webship-js @webship-js/docmost-steps
```

Then add its steps to `cucumber.js`, after those of webship-js, as in [From nothing to a green run](#from-nothing-to-a-green-run).

The pack shares no phrase with webship-js, and loads beside the visual comparison pack (`@webship-js/diffy-steps`).
Packs for other systems use some of the same words (`I log out`, `I should be logged in as "…"`, `the login should
be refused with "…"`, `I should see the notice "…"`, `I open the space "…"`, `I create the page "…"`): a project that
tests two systems loads each pack in a profile of its own.

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-docmost`](https://github.com/webship/workspace-docmost) plugin builds the site and wires this
pack into its tests: see [its Install section](https://github.com/webship/workspace-docmost#install).

## Steps

Each step's JSDoc in [`tests/step-definitions/`](tests/step-definitions) gives five ways to write it and what it says
when it fails. In short:

### The session, notices and forms

| Step | |
| --- | --- |
| `I log in as "…"`, `I am logged in as "…"`, `I try to log in with the email "…" and the password "…"`, `I log out` | Sign in and out |
| `I should (not) be logged in (as "…")`, `the login should be refused with "…"` | Who is signed in |
| `I set up the workspace "…" as "…"` | The setup form of a new instance |
| `I should (not) see the notice "…"` | The app's notices (its toast messages) |
| `the field "…" should (not) show the error "…"` | The error a form shows under a field |

### Spaces

| Step | |
| --- | --- |
| `I open the space "…"`, `the list of spaces should (not) show "…"` | The list of spaces |
| `I create the space "…" with the slug "…" (and the description "…")`, `I try to create the space "…" with the slug "…"` | A new space, and the errors of its form |
| `I open the "Members" tab of the space settings` | The space's settings |
| `I add "…" to the members of the space as "Can view"`, `I remove "…" from the members of the space`, `the members of the space should (not) list "…" (as "…")` | Its members and their roles |
| `I move the space to the trash`, `I delete the space "…" from the trash for good`, `the trash of spaces should (not) hold "…"` | Deleting a space |

### Pages

| Step | |
| --- | --- |
| `I create the page "…"`, `I create the page "…" under "…"` | A new page, or a sub-page |
| `I open the page "…"`, `I expand the page "…" in the page tree`, `the page tree should (not) show "…"` | The page tree |
| `I change the page title to "…"`, `the page title should (not) be "…"` | The title |
| `I add the paragraph "…" to the page content`, `I add the (level 3) heading "…" to the page content`, `I add the list "a, b" to the page content` | The content, typed as a person types |
| `the page content should (not) show "…"`, `the page content should (not) show the heading "…"`, `the app should have stored "…" in the page` | What the page shows, and what the app stored |
| `the breadcrumb should read "… / …"` | The breadcrumb |
| `I choose "…" from the page actions`, `the favorites should (not) list "…"` | The page actions menu; favourites |
| `the page history should (not) list a version by "…" (within N seconds)` | The page history |
| `I move the page to the space "…"` | Moving a page to another space |
| `I move the page to the trash`, `I open the trash of the space`, `the trash should (not) hold "…"`, `I restore the page "…" from the trash`, `I delete the page "…" from the trash for good` | The trash of a space |

### Comments and sharing

| Step | |
| --- | --- |
| `I add the comment "…"`, `I reply "…" to the comment "…"`, `I resolve / reopen / delete the comment "…"` | Comments |
| `the (open / resolved) comments should (not) show "…"` | What the comments panel shows |
| `I share the page to the web`, `I stop sharing the page to the web`, `the page should (not) be shared to the web` | Sharing a page |
| `I open the public link of the page`, `I should (not) see the shared page "…"` | The public link, as a visitor |

### People, search and preferences

| Step | |
| --- | --- |
| `the members of the workspace should (not) list "…" (as "Owner")` | The members of the workspace |
| `I invite "…" to the workspace as "Member"`, `the pending invitations should (not) list "…"`, `I revoke the invitation of "…"` | Invitations |
| `I create the group "…" (with the description "…")`, `I add "…" to the group "…"`, `the group "…" should (not) list "…"`, `the groups should (not) list "…"`, `I delete the group "…"` | Groups |
| `I search the pages for "…"`, `the search should (not) find the page "…"`, `the search should find nothing` | The search |
| `I turn on / off the preference "…"`, `the preference "…" should be on / off`, `I choose the "Dark" theme`, `the page should be drawn in the dark scheme` | Preferences |

webship-js's own `When I press "…"`, `Then I should (not) see "…"` and `When I go to "…"` do the rest.

## Rules of a suite

- **Accounts are configuration.** The build makes them; a scenario never creates or deletes one. The one exception is
  the `@first-run` feature, which sets up the owner of a new instance once.
- **What a scenario makes, it removes.** Name things `webship-test …`; a page goes to the trash and is deleted from it
  for good, a space too. `CLEAN_ONLY=1 .github/scripts/build-ddev-site.sh` removes what a run that stopped half-way
  left behind.
- **The test content of the build is read, never changed.** A scenario that marks it (a favourite, a comment) takes
  the mark away again.

## What the app does that a suite meets

- The editor shows a page read-only until its live copy is in step with the server (a WebSocket); text typed before
  that is lost without a word. The content steps wait for the editor to take typing.
- The editor sends what is typed to the server as it is typed, and the server stores it about ten seconds later (or
  when the last editor of the page closes). A visitor of a public link sees what is stored:
  `the app should have stored "…" in the page` waits for it.
- A page's first version in its history is saved about a minute after an edit is stored; later ones every five
  minutes (the `PAGE_HISTORY_INTERVAL` setting). The history step takes its length from the phrase.
- The title is saved as it is typed, and the page tree shows the new title; the page's address follows the title.
- A new sub-page does not take the focus into its title; the step clicks it.
- The buttons of a page in the tree and the menu of a comment show on hover.
- The app allows ten sign-ins a minute. The session steps take up the session this run opened for the account instead
  of sending the form again (`wiki.reuseSessions`, on by default).
- Page permissions, verified pages, two-factor sign-in, API keys and the audit log are paid features: the app shows
  them turned off.

## Users and roles

| User | Email | Role | What they can do |
| --- | --- | --- | --- |
| `administrator` | `administrator@example.com` | Owner of the workspace | Everything |
| `member` | `member@example.com` | Member | Read and write the spaces "Everyone" may edit; no invitations, no groups, no new spaces |

## The test site

The build script [`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes the site in a DDEV
project of type `php` (nginx, no database container of DDEV's), Node.js 24, with three more services
([`site/ddev/docker-compose.wiki.yaml`](site/ddev/docker-compose.wiki.yaml)), each container capped at 1 GB:

1. `postgres` (`postgres:18-alpine`) and `redis` (`redis:8-alpine`), the app's database and queue;
2. `wiki`: the app from its official image (`docmost/docmost:0.98.2`), telemetry and link previews off, mail sent
   nowhere; nginx ([`site/ddev/nginx-site.conf`](site/ddev/nginx-site.conf)) sends the project's address to it,
   WebSockets included. Its secret and database password are made once into `.ddev/.env.wiki`, a file only its owner
   reads;
3. with `FIRST_RUN=1` nothing more: the app shows its setup form. Otherwise, through the app's own API: the workspace
   "Webship Wiki" and its owner, the member (invited, and the invitation accepted with the link the API gives), the
   space "Handbook" (slug `handbook`) with the pages "Getting started" (with "Install" under it) and "Release notes",
   and the group "Everyone" as its writers. The app makes the space "General" itself.

Settings: `PROJECT_NAME`, `SITE_DIR`, `APP_VERSION`, `DB_IMAGE`, `REDIS_IMAGE`, `ACCOUNT_PASSWORD`, `MEMORY_LIMIT`,
`START_LOCK`, `FIRST_RUN`; `ACCOUNTS_ONLY=1` makes the accounts and the content again, `COUNTS_ONLY=1` prints what the
site holds, `CLEAN_ONLY=1` removes what a run left behind.

The app's own tests are unit tests of its code (no browser suite); the steps come from the app as it is, explored in a
browser.

## Not covered

- The editor's slash commands, tables, images and files, diagrams, embeds, mentions, page templates, import and
  export; page labels; space archive and export; the workspace's general settings, public sharing settings,
  announcements and integrations; profile changes, password changes and sessions; notifications; the paid features
  (page permissions, verified pages, AI, two-factor sign-in, SSO, API keys, the audit log); other languages than
  English.

## Licence

MIT, see [LICENSE](LICENSE).

---

Logo: Docmost's app icon, from its repository (`apps/client/public/icons/app-icon-192x192.png` of v0.98.2, in the
AGPL-3.0 part of the repository), unmodified.
