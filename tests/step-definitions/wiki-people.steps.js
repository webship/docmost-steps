/**
 * @file People: the members of the workspace and their roles, invitations, groups and their members.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./wiki-helpers');

/**
 * Opens the members page of the workspace settings on its "Members" or "Pending" list and returns the main part.
 *
 * @param {object} world - The cucumber World.
 * @param {string} list - "Members" or "Pending".
 */
async function openMembers(world, list) {
  await h.openPage(world, list === 'Pending' ? 'settings/members?tab=invites' : 'settings/members');
  const main = world.page.getByRole('main');
  await h.shown(world, main.getByRole('heading', { name: 'Members', exact: true }), { message: 'The members page did not open.', found: async () => h.headings(world) }, 'page');
  // The two lists are a segmented control: radios hidden under their labels ("Members (2)", "Pending (0)").
  const label = main.getByText(new RegExp(`^${list} \\(\\d+\\)$`));
  await h.shown(world, label, { message: `The members page has no "${list}" list.`, found: async () => `the lists ${h.quoted(await h.visibleTexts(main.locator('label')))}` }, 'page');
  const radio = main.getByRole('radio', { name: new RegExp(`^${list} \\(\\d+\\)$`) });
  await h.setChecked(radio, true, { timeout: h.waitBudget(world, 'lookup') });
  await h.tableDrawn(world, main);
  return main;
}

/**
 * The members of the workspace (its settings' "Members" page) list a person by name or email address, with a role
 * ("Owner", "Admin", "Member") when given, or do not list them.
 *
 * Example #1: Then the members of the workspace should list "administrator@example.com" as "Owner"
 * Example #2: Then the members of the workspace should list "member@example.com" as "Member"
 * Example #3: And the members of the workspace should list "member"
 * Example #4: Then the members of the workspace should not list "guest@example.com"
 * Example #5: Then the members of the workspace should list "administrator"
 */
Then(/^the members of the workspace should( not)? list "([^"]*)"(?: as "([^"]*)")?$/, async function (negated, who, role) {
  const main = await openMembers(this, 'Members');
  let row = h.rowOf(main, who);
  if (role) row = row.filter({ has: this.page.getByText(role, { exact: true }) });
  await h.presence(this, row, Boolean(negated), {
    message: (not) => (not ? `The members of the workspace still list "${who}"${role ? ` as "${role}"` : ''}.` : `The members of the workspace do not list "${who}"${role ? ` as "${role}"` : ''}.`),
    found: async () => `the rows ${h.quoted(await h.rowNames(main))}`,
  });
});

/**
 * Invite a person to the workspace by email address, with a role ("Member" or "Admin"), through the "Invite members"
 * dialog of the members page. No account is made until the person accepts; the invitation waits in the "Pending"
 * list.
 *
 * Example #1: When I invite "webship-test@example.com" to the workspace as "Member"
 * Example #2: When I invite "webship-test-admin@example.com" to the workspace as "Admin"
 * Example #3: And we invite "guest@example.com" to the workspace as "Member"
 * Example #4: When invite "webship-test@example.com" to the workspace as "Member"
 * Example #5: Then I invite "writer@example.com" to the workspace as "Member"
 */
When(/^(?:I |we )*invite "([^"]*)" to the workspace as "([^"]*)"$/, async function (email, role) {
  const main = await openMembers(this, 'Members');
  await h.press(this, main, 'Invite members', 'only the owner and the admins of the workspace may invite.');
  const box = await h.openDialog(this, 'Invite new members');
  await h.typeLocator(this.page, box.getByRole('combobox', { name: 'Invite by email', exact: true }), email, { world: this, name: 'Invite by email', leave: 'Enter', expect: false });
  await h.shown(this, box.getByText(email, { exact: true }), { message: `The dialog did not take the address "${email}".`, hint: 'give a whole email address.' }, 'step');
  await h.chooseOption(this.page, box.getByRole('combobox', { name: 'Select role', exact: true }), role, { world: this, name: 'Select role', type: null, exact: false });
  await h.press(this, box, 'Send invitation');
  await h.gone(this, h.dialog(this, 'Invite new members'), {
    message: `The invitation of "${email}" was not sent: the dialog stayed open.`,
    found: async () => `the notices ${h.quoted(await h.notices(this))}`,
  }, 'page');
});

/**
 * The pending invitations of the workspace (the members page's "Pending" list) list an email address, with a role
 * when given, or do not.
 *
 * Example #1: Then the pending invitations should list "webship-test@example.com" as "Member"
 * Example #2: Then the pending invitations should not list "webship-test@example.com"
 * Example #3: And the pending invitations should list "webship-test-admin@example.com" as "Admin"
 * Example #4: Then the pending invitations should list "guest@example.com"
 * Example #5: Then the pending invitations should not list "guest@example.com"
 */
Then(/^the pending invitations should( not)? list "([^"]*)"(?: as "([^"]*)")?$/, async function (negated, email, role) {
  const main = await openMembers(this, 'Pending');
  let row = h.rowOf(main, email);
  if (role) row = row.filter({ has: this.page.getByText(role, { exact: true }) });
  await h.presence(this, row, Boolean(negated), {
    message: (not) => (not ? `The pending invitations still list "${email}".` : `The pending invitations do not list "${email}"${role ? ` as "${role}"` : ''}.`),
    found: async () => `the rows ${h.quoted(await h.rowNames(main))}`,
    hint: negated ? 'revoke it first: When I revoke the invitation of "…"' : 'invite first: When I invite "…" to the workspace as "Member"',
  });
});

/**
 * Revoke a pending invitation (its row's "Invite actions", "Revoke invitation", then the dialog's "Revoke"): its link
 * stops working and the row goes.
 *
 * Example #1: When I revoke the invitation of "webship-test@example.com"
 * Example #2: And we revoke the invitation of "webship-test-admin@example.com"
 * Example #3: When revoke the invitation of "guest@example.com"
 * Example #4: When I revoke the invitation of "writer@example.com"
 * Example #5: Then I revoke the invitation of "webship-test@example.com"
 */
When(/^(?:I |we )*revoke the invitation of "([^"]*)"$/, async function (email) {
  const main = await openMembers(this, 'Pending');
  const row = h.rowOf(main, email);
  await h.shown(this, row, { message: `There is no pending invitation of "${email}".`, found: async () => `the rows ${h.quoted(await h.rowNames(main))}` });
  await h.menuChoice(this, row.getByRole('button', { name: 'Invite actions', exact: true }), 'Revoke invitation', `actions of "${email}"`);
  await h.confirm(this, 'Revoke invitation', 'Revoke');
  await h.gone(this, row, { message: `The invitation of "${email}" is still pending.` }, 'page');
});

/** Opens the groups page of the workspace settings and returns its main part. */
async function openGroups(world) {
  await h.openPage(world, 'settings/groups');
  const main = world.page.getByRole('main');
  await h.shown(world, main.getByRole('heading', { name: 'Groups', exact: true }), { message: 'The groups page did not open.', found: async () => h.headings(world) }, 'page');
  await h.tableDrawn(world, main);
  return main;
}

/**
 * Make a group of the workspace (the groups page's "Create group" dialog), with a description when given; the
 * group's page opens.
 *
 * Example #1: When I create the group "webship-test group"
 * Example #2: When I create the group "Writers" with the description "People who write the handbook"
 * Example #3: And we create the group "webship-test readers"
 * Example #4: When create the group "Engineering"
 * Example #5: When I create the group "webship-test group" with the description "Made by a test"
 */
When(/^(?:I |we )*create the group "([^"]*)"(?: with the description "([^"]*)")?$/, async function (name, description) {
  const main = await openGroups(this);
  await h.press(this, main, 'Create group', 'only the owner and the admins of the workspace may make groups.');
  const box = await h.openDialog(this, 'Create group');
  await h.fillLocator(this.page, h.field(box, 'Group name'), name, 'Group name');
  if (description !== undefined) await h.fillLocator(this.page, h.field(box, 'Group description'), description, 'Group description');
  await h.press(this, box, 'Create');
  await h.reached(this, /\/settings\/groups\/[^/]+$/, { message: `The group "${name}" did not open after it was made.`, found: async () => `the notices ${h.quoted(await h.notices(this))}` });
  await h.shown(this, this.page.getByRole('main').getByRole('heading', { name, exact: true }), { message: `The group page does not show "${name}".`, found: async () => h.headings(this) }, 'page');
});

/**
 * The groups of the workspace (its settings' "Groups" page) list a group, or do not.
 *
 * Example #1: Then the groups should list "Everyone"
 * Example #2: Then the groups should not list "webship-test group"
 * Example #3: And the groups should list "webship-test group"
 * Example #4: Then the groups should list "Writers"
 * Example #5: Then the groups should not list "Readers"
 */
Then(/^the groups should( not)? list "([^"]*)"$/, async function (negated, name) {
  const main = await openGroups(this);
  await h.presence(this, main.getByRole('button', { name: `Group actions for ${name}`, exact: true }), Boolean(negated), {
    message: (not) => (not ? `The groups still list "${name}".` : `The groups do not list "${name}".`),
    found: async () => `the rows ${h.quoted(await h.rowNames(main))}`,
  });
});

/**
 * Delete a group of the workspace (its row's "Group actions", "Delete group", then the dialog's "Delete"); its
 * members lose what the group gave them.
 *
 * Example #1: When I delete the group "webship-test group"
 * Example #2: And we delete the group "webship-test readers"
 * Example #3: When delete the group "Writers"
 * Example #4: When I delete the group "Engineering"
 * Example #5: Then I delete the group "webship-test group"
 */
When(/^(?:I |we )*delete the group "([^"]*)"$/, async function (name) {
  const main = await openGroups(this);
  const actions = main.getByRole('button', { name: `Group actions for ${name}`, exact: true });
  await h.shown(this, actions, { message: `The groups list no group "${name}".`, found: async () => `the rows ${h.quoted(await h.rowNames(main))}` });
  await h.menuChoice(this, actions, 'Delete group', `actions of "${name}"`);
  await h.confirm(this, 'Delete group', 'Delete');
  await h.gone(this, main.getByRole('button', { name: `Group actions for ${name}`, exact: true }), { message: `The groups still list "${name}".` }, 'page');
});

/**
 * Add a member of the workspace to a group (the group's page, "Add group members"): the name is typed and picked
 * from the list the box offers.
 *
 * Example #1: When I add "member" to the group "webship-test group"
 * Example #2: And we add "administrator" to the group "webship-test group"
 * Example #3: When add "member" to the group "Writers"
 * Example #4: When I add "administrator" to the group "Engineering"
 * Example #5: Then I add "member" to the group "webship-test readers"
 */
When(/^(?:I |we )*add "([^"]*)" to the group "([^"]*)"$/, async function (person, group) {
  await openGroupPage(this, group);
  await h.press(this, this.page.getByRole('main'), 'Add group members');
  const box = await h.openDialog(this, 'Add group members');
  await h.chooseOption(this.page, box.getByRole('combobox', { name: 'Add group members', exact: true }), person, { world: this, name: 'Add group members', expect: false, exact: false });
  // The box keeps the choice as a pill and its list stays open over the button.
  await this.page.keyboard.press('Escape');
  await h.press(this, box, 'Add');
  await h.gone(this, h.dialog(this, 'Add group members'), { message: 'The "Add group members" dialog did not close.' }, 'page');
});

/** Opens the page of a group from the groups page. */
async function openGroupPage(world, group) {
  const main = await openGroups(world);
  const link = main.getByRole('link').filter({ has: world.page.getByText(group, { exact: true }) }).first();
  await h.shown(world, link, { message: `The groups list no group "${group}".`, found: async () => `the rows ${h.quoted(await h.rowNames(main))}` });
  await h.clickLocator(world.page, link, group, { world });
  await h.reached(world, /\/settings\/groups\/[^/]+$/, { message: `The group "${group}" did not open.` });
  await h.tableDrawn(world, world.page.getByRole('main'));
}

/**
 * The members of a group (its page) list a person, or do not.
 *
 * Example #1: Then the group "webship-test group" should list "member"
 * Example #2: Then the group "webship-test group" should not list "administrator"
 * Example #3: And the group "Everyone" should list "administrator"
 * Example #4: Then the group "Everyone" should list "member@example.com"
 * Example #5: Then the group "Writers" should not list "member"
 */
Then(/^the group "([^"]*)" should( not)? list "([^"]*)"$/, async function (group, negated, person) {
  await openGroupPage(this, group);
  const main = this.page.getByRole('main');
  await h.presence(this, h.rowOf(main, person), Boolean(negated), {
    message: (not) => (not ? `The group "${group}" still lists "${person}".` : `The group "${group}" does not list "${person}".`),
    found: async () => `the rows ${h.quoted(await h.rowNames(main))}`,
  });
});
