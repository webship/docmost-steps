/**
 * @file Signing in and out, who is signed in, the setup of a new workspace, and the notices and field errors of the
 * app's forms.
 */
const { Before, Given, When, Then } = require('@cucumber/cucumber');
const h = require('./wiki-helpers');

// webship-js fills the selector registry in its own Before hook, which is registered first: the preset's names are
// added after it, so the project's own names win.
Before(function () {
  h.mergeSelectorPreset(this);
  this.__wikiHandle = null;
});

/**
 * Opens the sign-in page from no session, fills its form and presses "Sign In".
 *
 * @param {object} world - The cucumber World.
 * @param {string} email - The email address.
 * @param {string} password - The password.
 */
async function submitSignIn(world, email, password) {
  // A new sign-in starts from no session: the app keeps its session in a cookie.
  await world.context.clearCookies();
  await h.openPage(world, 'login');
  const button = world.page.getByRole('button', { name: 'Sign In', exact: true });
  await h.shown(world, button, {
    message: 'There is no sign-in form on the sign-in page.',
    found: async () => h.headings(world),
    hint: 'check launchUrl in cucumber.js: it is the address of the wiki; a new instance shows its setup form first (When I set up the workspace "…" as "administrator").',
  }, 'page');
  await h.fillLocator(world.page, h.field(world.page, 'Email'), email, 'Email');
  await h.fillLocator(world.page, h.field(world.page, 'Password'), password, 'Password');
  await h.clickLocator(world.page, button, 'Sign In', { world });
}

/**
 * The sessions this run opened, by account handle: the browser storage of each, so a later scenario of the same
 * account starts from it instead of sending the sign-in form again (the app allows ten sign-ins a minute; a suite of
 * many scenarios would meet that limit). A session the app no longer knows is dropped and the form is used.
 * worldParameters.wiki.reuseSessions: false always uses the form.
 */
const SESSIONS = new Map();

/**
 * Starts from the session this run saved for an account, when there is one and the app still knows it.
 *
 * @param {object} world - The cucumber World.
 * @param {string} handle - The handle of the account.
 * @returns {Promise<boolean>} True when the session was taken up again.
 */
async function resumeSession(world, handle) {
  const saved = SESSIONS.get(handle);
  if (!saved || h.settings(world).reuseSessions === false) return false;
  await world.replaceContext({ storageState: saved });
  await h.openPage(world, 'home');
  if ((await h.signedInAs(world)) === h.resolveUser(world, handle).username) return true;
  SESSIONS.delete(handle);
  return false;
}

/**
 * Signs in as an account of worldParameters.users and proves the session from the account menu, which names the
 * account's email address.
 *
 * @param {object} world - The cucumber World.
 * @param {string} handle - The handle of the account.
 */
async function signIn(world, handle) {
  const user = h.resolveUser(world, handle);
  if (await resumeSession(world, handle)) {
    world.__wikiHandle = handle;
    return;
  }
  await submitSignIn(world, user.username, user.password);
  await h.reached(world, (url) => !/\/login$/.test(url.pathname), {
    message: `The sign-in as "${handle}" did not leave the sign-in page.`,
    found: async () => {
      const said = await h.notices(world);
      return said.length ? `the page says ${h.quoted(said)}` : 'no message at all';
    },
    hint: 'check the email address and the password of the account in worldParameters.users, and that the build made it (ACCOUNTS_ONLY=1 .github/scripts/build-ddev-site.sh); the app allows ten sign-ins a minute.',
  });
  const who = await h.signedInAs(world);
  if (who !== user.username) {
    throw h.failure(world.page, `The sign-in as "${handle}" did not open a session of "${user.username}".`, {
      found: who ? `the account menu names "${who}"` : `no account menu; ${await h.headings(world)}`,
      hint: 'the username of an account in worldParameters.users is its email address.',
    });
  }
  world.__wikiHandle = handle;
  SESSIONS.set(handle, await world.context.storageState());
}

/**
 * Sign in through the sign-in form as an account of worldParameters.users, by its handle, and prove the session from
 * the account menu of the header (it names the account's email address).
 *
 * Example #1: Given I log in as "administrator"
 * Example #2: When I log in as "member"
 * Example #3: And we log in as "administrator"
 * Example #4: Given log in as "member"
 * Example #5: When I log in as "administrator"
 */
When(/^(?:I |we )*log in as "([^"]*)"$/, async function (handle) {
  await signIn(this, handle);
});

/**
 * A session of an account of worldParameters.users, opened through the sign-in form, as the first step of a scenario.
 * The account menu proves it.
 *
 * Example #1: Given I am logged in as "administrator"
 * Example #2: Given I am logged in as "member"
 * Example #3: And we are logged in as "administrator"
 * Example #4: Given am logged in as "member"
 * Example #5: Given I am logged in as "administrator"
 */
Given(/^(?:I |we )*(?:am|are) logged in as "([^"]*)"$/, async function (handle) {
  await signIn(this, handle);
});

/**
 * Try to sign in with an email address and a password the scenario gives (for the refusals): the step only fills and
 * sends the form; the next step says what the page should show.
 *
 * Example #1: When I try to log in with the email "administrator@example.com" and the password "wrong-password"
 * Example #2: When I try to log in with the email "nobody@example.com" and the password "Not-the-password-1"
 * Example #3: And we try to log in with the email "member@example.com" and the password "12345678"
 * Example #4: When try to log in with the email "member@example.com" and the password "not-it-at-all"
 * Example #5: When I try to log in with the email "someone@example.org" and the password "secret-words"
 */
When(/^(?:I |we )*try to log in with the email "([^"]*)" and the password "([^"]*)"$/, async function (email, password) {
  await submitSignIn(this, email, password);
});

/**
 * The sign-in was refused: the page stays on the sign-in form and shows the app's notice with this text.
 *
 * Example #1: Then the login should be refused with "Email or password does not match"
 * Example #2: Then the login should be refused with "does not match"
 * Example #3: And the login should be refused with "Email or password does not match"
 * Example #4: Then the login should be refused with "Email or password"
 * Example #5: Then the login should be refused with "password does not match"
 */
Then(/^the login should be refused with "([^"]*)"$/, async function (text) {
  const notice = this.page.locator(h.sel(this, 'notice')).filter({ hasText: text });
  await h.shown(this, notice, {
    message: `The sign-in page shows no notice "${text}".`,
    found: async () => {
      const said = await h.notices(this);
      if (!/\/login$/.test(new URL(this.page.url()).pathname)) return 'the sign-in went through: the page left the sign-in form';
      return said.length ? `the notices ${h.quoted(said)}` : 'no notice';
    },
    hint: 'try to log in first: When I try to log in with the email "…" and the password "…"',
  }, 'page');
  if (!/\/login$/.test(new URL(this.page.url()).pathname)) {
    throw h.failure(this.page, 'The sign-in went through, though the notice showed.', { hint: 'use a password that is not the account\'s.' });
  }
});

/**
 * Sign out through the account menu of the header ("Logout"), and prove the session ended: the sign-in form shows.
 *
 * Example #1: When I log out
 * Example #2: And we log out
 * Example #3: When log out
 * Example #4: Then I log out
 * Example #5: Given I log out
 */
When(/^(?:I |we )*log out$/, async function () {
  await h.menuChoice(this, h.accountMenu(this), 'Logout', 'account menu');
  await h.reached(this, /\/login/, { message: 'The sign-out did not open the sign-in page.' });
  await h.shown(this, this.page.getByRole('button', { name: 'Sign In', exact: true }), {
    message: 'The sign-out did not show the sign-in form.',
    found: async () => h.headings(this),
  }, 'page');
  this.__wikiHandle = null;
});

/**
 * Who is signed in, from the account menu of the header: an open session (of an account of worldParameters.users,
 * named by its handle), or none (the page shows the sign-in form instead).
 *
 * Example #1: Then I should be logged in as "administrator"
 * Example #2: Then I should not be logged in
 * Example #3: And we should be logged in as "member"
 * Example #4: Then I should be logged in
 * Example #5: Then should not be logged in as "member"
 */
Then(/^(?:I |we )*should( not)? be logged in(?: as "([^"]*)")?$/, async function (negated, handle) {
  const who = await h.signedInAs(this);
  const wanted = handle ? h.resolveUser(this, handle).username : null;
  const holds = wanted ? who === wanted : Boolean(who);
  if (holds === Boolean(negated)) {
    throw h.failure(this.page, negated
      ? `A session${wanted ? ` of "${wanted}"` : ''} is open.`
      : `No session${wanted ? ` of "${wanted}"` : ''} is open.`, {
      found: who ? `the account menu names "${who}"` : 'the sign-in form, or a page without the account menu',
      hint: negated ? 'log out first: When I log out' : `log in first: When I log in as "${handle || 'administrator'}"`,
    });
  }
});

/**
 * Set up a new instance: its setup form makes the workspace and its owner, an account of worldParameters.users (its
 * display name is its handle), and opens the owner's session. The setup form shows only while the instance has no
 * workspace (a build with FIRST_RUN=1).
 *
 * Example #1: When I set up the workspace "Webship Wiki" as "administrator"
 * Example #2: Given we set up the workspace "Team Wiki" as "administrator"
 * Example #3: When set up the workspace "Docs" as "owner"
 * Example #4: And I set up the workspace "Webship Wiki" as "administrator"
 * Example #5: When I set up the workspace "Handbook" as "administrator"
 */
When(/^(?:I |we )*set up the workspace "([^"]*)" as "([^"]*)"$/, async function (workspace, handle) {
  const user = h.resolveUser(this, handle);
  await h.openPage(this, 'setup/register');
  const button = this.page.getByRole('button', { name: 'Create workspace', exact: true });
  await h.shown(this, button, {
    message: 'The setup form is not there.',
    found: async () => `the page ${this.page.url()}; ${await h.headings(this)}`,
    hint: 'the setup form shows only on a new instance with no workspace: build the site with FIRST_RUN=1.',
  }, 'page');
  await h.fillLocator(this.page, h.field(this.page, 'Workspace Name'), workspace, 'Workspace Name');
  await h.fillLocator(this.page, h.field(this.page, 'Your Name'), user.name || handle, 'Your Name');
  await h.fillLocator(this.page, h.field(this.page, 'Your Email'), user.username, 'Your Email');
  await h.fillLocator(this.page, h.field(this.page, 'Password'), user.password, 'Password');
  await h.clickLocator(this.page, button, 'Create workspace', { world: this });
  await h.reached(this, /\/home$/, {
    message: `The setup of the workspace "${workspace}" did not open its home page.`,
    found: async () => `the page says ${h.quoted([...await h.notices(this), ...await h.visibleTexts(this.page.locator('[aria-invalid="true"]'))])}`,
    hint: 'check the account in worldParameters.users: a password of eight characters or more, a real email address.',
  });
  this.__wikiHandle = handle;
});

/**
 * The app shows a notice (its toast message at the corner of the page) with this text, or none such.
 *
 * Example #1: Then I should see the notice "Page moved to trash"
 * Example #2: Then I should not see the notice "Comment deleted successfully"
 * Example #3: And we should see the notice "Space created successfully"
 * Example #4: Then should see the notice "Invitation sent"
 * Example #5: Then I should see the notice "Group deleted successfully"
 */
Then(/^(?:I |we )*should( not)? see the notice "([^"]*)"$/, async function (negated, text) {
  await h.presence(this, this.page.locator(h.sel(this, 'notice')).filter({ hasText: text }), Boolean(negated), {
    message: (not) => (not ? `The notice "${text}" is still shown.` : `The page shows no notice "${text}".`),
    found: async () => `the notices ${h.quoted(await h.notices(this))}`,
    hint: negated ? 'a notice closes by itself after a few seconds; wait for what replaces it instead.' : 'a notice shows for a few seconds after the action: check it right after the step that makes it.',
  }, 'page');
});

/**
 * A field of a form (by its label) shows an error message under it, or shows none: the message the field points to
 * (its aria-describedby) once the form marks it invalid.
 *
 * Example #1: Then the field "Your Email" should show the error "Email is required"
 * Example #2: Then the field "Space name" should not show the error "Too small"
 * Example #3: And the field "Password" should show the error "Password must be at least 8 characters"
 * Example #4: Then the field "Your Name" should show the error "Name is required"
 * Example #5: Then the field "Space slug" should show the error "must start with a letter or number"
 */
Then(/^the field "([^"]*)" should( not)? show the error "([^"]*)"$/, async function (label, negated, text) {
  const field = h.field(this.page, label).filter({ visible: true });
  await h.shown(this, field, {
    message: `The page has no field "${label}".`,
    found: async () => `the fields ${h.quoted(await h.visibleTexts(this.page.locator('label')))}`,
    hint: 'name the field by its label, letter case included.',
  }, 'page');
  const read = async () => {
    const ids = String((await field.first().getAttribute('aria-describedby')) || '').split(/\s+/).filter(Boolean);
    const texts = [];
    for (const id of ids) {
      const target = this.page.locator(`[id="${id}"]`);
      if (await target.count()) texts.push(h.clean(await target.first().innerText()));
    }
    return texts.join(' ');
  };
  await h.eventually(this, read, (said) => said.includes(text) !== Boolean(negated), {
    message: negated ? `The field "${label}" shows the error "${text}".` : `The field "${label}" shows no error "${text}".`,
    found: (said) => (said ? `it says "${h.excerpt(said, 120)}"` : 'no error under it'),
    hint: negated ? 'correct the value first.' : 'send the form first: When I press "…"',
  });
});

module.exports = { signIn, SESSIONS };
