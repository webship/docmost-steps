/**
 * @file Spaces: opening one, the list of spaces, making one, its members, and putting it in the trash and away for
 * good.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./wiki-helpers');

/**
 * Open a space from the list of spaces, by its name: its sidebar and page tree show.
 *
 * Example #1: When I open the space "Handbook"
 * Example #2: Given I open the space "General"
 * Example #3: And we open the space "Handbook"
 * Example #4: When open the space "webship-test space"
 * Example #5: When I open the space "Engineering"
 */
When(/^(?:I |we )*open the space "([^"]*)"$/, async function (name) {
  await h.openSpace(this, name);
});

/**
 * The list of spaces (the "Spaces" page) shows a space by its name, or does not.
 *
 * Example #1: Then the list of spaces should show "Handbook"
 * Example #2: Then the list of spaces should not show "webship-test space"
 * Example #3: And the list of spaces should show "General"
 * Example #4: Then the list of spaces should show "Engineering"
 * Example #5: Then the list of spaces should not show "Archive"
 */
Then(/^the list of spaces should( not)? show "([^"]*)"$/, async function (negated, name) {
  await h.openPage(this, 'spaces');
  const table = this.page.getByRole('main').getByRole('table');
  await h.tableDrawn(this, this.page.getByRole('main'));
  const link = h.spaceLink(this, table, name);
  await h.presence(this, link, Boolean(negated), {
    message: (not) => (not ? `The list of spaces still shows "${name}".` : `The list of spaces has no space "${name}".`),
    found: async () => `the spaces ${h.quoted(await h.spaceNames(table))}`,
    hint: negated ? 'move it to the trash first: When I move the space "…" to the trash' : 'make it first: When I create the space "…" with the slug "…"',
  });
});

/**
 * Make a space through the "Create space" dialog of the Spaces page: its name, the slug of its address and, when
 * given, its description. The new space opens.
 *
 * Example #1: When I create the space "webship-test space" with the slug "webship-test-space"
 * Example #2: When I create the space "Engineering" with the slug "eng" and the description "How we build"
 * Example #3: And we create the space "webship-test notes" with the slug "webship-test-notes"
 * Example #4: When create the space "Docs" with the slug "docs"
 * Example #5: When I create the space "webship-test space" with the slug "webship-test-space" and the description "Made by a test"
 */
When(/^(?:I |we )*create the space "([^"]*)" with the slug "([^"]*)"(?: and the description "([^"]*)")?$/, async function (name, slug, description) {
  await h.openPage(this, 'spaces');
  await h.press(this, this.page.getByRole('main'), 'Create space', 'an account that is not an admin of the workspace may not make spaces.');
  const box = await h.openDialog(this, 'Create space');
  await h.fillLocator(this.page, h.field(box, 'Space name'), name, 'Space name');
  await h.fillLocator(this.page, h.field(box, 'Space slug'), slug, 'Space slug');
  if (description !== undefined) await h.fillLocator(this.page, h.field(box, 'Space description'), description, 'Space description');
  await h.press(this, box, 'Create');
  await h.reached(this, (url) => url.pathname === `/s/${slug}`, {
    message: `The space "${name}" did not open after it was made.`,
    found: async () => `the dialog says ${h.quoted(await h.visibleTexts(box.locator('[role="alert"], .mantine-InputWrapper-error')))}; the notices ${h.quoted(await h.notices(this))}`,
    hint: 'a slug starts with a letter or a number and is not taken by another space.',
  });
});

/**
 * Open the "Create space" dialog and send it with what the scenario gives (for the errors of the form): the dialog
 * stays open on an error, and the next step reads it.
 *
 * Example #1: When I try to create the space "" with the slug ""
 * Example #2: When I try to create the space "x" with the slug "-bad"
 * Example #3: And we try to create the space "Handbook" with the slug "handbook"
 * Example #4: When try to create the space "A" with the slug "a"
 * Example #5: When I try to create the space "webship-test space" with the slug "_x"
 */
When(/^(?:I |we )*try to create the space "([^"]*)" with the slug "([^"]*)"$/, async function (name, slug) {
  await h.openPage(this, 'spaces');
  await h.press(this, this.page.getByRole('main'), 'Create space');
  const box = await h.openDialog(this, 'Create space');
  await h.fillLocator(this.page, h.field(box, 'Space name'), name, 'Space name');
  await h.fillLocator(this.page, h.field(box, 'Space slug'), slug, 'Space slug');
  await h.press(this, box, 'Create');
});

/**
 * Open the settings of the space open now (its "Space settings" dialog) on one of its tabs: "Settings", "Members" or
 * "Security".
 *
 * Example #1: When I open the "Members" tab of the space settings
 * Example #2: When I open the "Settings" tab of the space settings
 * Example #3: And we open the "Members" tab of the space settings
 * Example #4: When open the "Security" tab of the space settings
 * Example #5: When I open the "Settings" tab of the space settings
 */
When(/^(?:I |we )*open the "([^"]*)" tab of the space settings$/, async function (tab) {
  await openSpaceSettings(this, tab);
});

/**
 * Opens the space settings dialog of the space open now on a tab, and returns the dialog.
 *
 * @param {object} world - The cucumber World.
 * @param {string} tab - The tab.
 */
async function openSpaceSettings(world, tab) {
  const box = world.page.getByRole('dialog').filter({ visible: true }).filter({ has: world.page.getByRole('tablist') });
  if (!(await box.count())) {
    await h.inSpace(world);
    await h.press(world, h.spaceNav(world), 'Space settings');
  }
  await h.shown(world, box, { message: 'The space settings did not open.', found: async () => h.headings(world) }, 'step');
  const target = box.first().getByRole('tab', { name: tab, exact: true });
  await h.shown(world, target, {
    message: `The space settings have no tab "${tab}".`,
    found: async () => `the tabs ${h.quoted(await h.visibleTexts(box.first().getByRole('tab')))}`,
  });
  await h.clickLocator(world.page, target, tab, { world });
  await h.shown(world, box.first().getByRole('tabpanel', { name: tab, exact: true }), { message: `The tab "${tab}" did not open.` }, 'step');
  await world.smartSettle();
  return box.first();
}

/**
 * Add a group or a person to the members of the space open now, with a role ("Full access", "Can edit", "Can view"),
 * through the "Add space members" dialog of its settings: the name is typed and picked from the list the box offers.
 *
 * Example #1: When I add "Everyone" to the members of the space as "Can view"
 * Example #2: When I add "member" to the members of the space as "Can edit"
 * Example #3: And we add "Everyone" to the members of the space as "Can edit"
 * Example #4: When add "administrator" to the members of the space as "Full access"
 * Example #5: When I add "Writers" to the members of the space as "Can view"
 */
When(/^(?:I |we )*add "([^"]*)" to the members of the space as "([^"]*)"$/, async function (name, role) {
  const settings = await openSpaceSettings(this, 'Members');
  await h.press(this, settings, 'Add space members');
  const box = await h.openDialog(this, 'Add space members');
  await h.chooseOption(this.page, box.getByRole('combobox', { name: 'Add members', exact: true }), name, {
    world: this, name: 'Add members', expect: false, exact: false,
  });
  // The box keeps the choice as a pill and stays open; the role list is the next control.
  await this.page.keyboard.press('Escape');
  await h.chooseOption(this.page, box.getByRole('combobox', { name: 'Select role', exact: true }), role, {
    world: this, name: 'Select role', type: null, exact: false,
  });
  await h.press(this, box, 'Add');
  await h.gone(this, h.dialog(this, 'Add space members'), { message: 'The "Add space members" dialog did not close.' }, 'page');
  await this.smartSettle();
});

/**
 * The members of the space open now (the "Members" tab of its settings) list a group or a person, with a role when
 * given, or do not list them.
 *
 * Example #1: Then the members of the space should list "Everyone" as "Can view"
 * Example #2: Then the members of the space should not list "Everyone"
 * Example #3: And the members of the space should list "administrator" as "Full access"
 * Example #4: Then the members of the space should list "Everyone"
 * Example #5: Then the members of the space should not list "member"
 */
Then(/^the members of the space should( not)? list "([^"]*)"(?: as "([^"]*)")?$/, async function (negated, name, role) {
  const settings = await openSpaceSettings(this, 'Members');
  const panel = settings.getByRole('tabpanel', { name: 'Members', exact: true });
  await h.tableDrawn(this, panel);
  let row = h.rowOf(panel, name);
  if (role) row = row.filter({ has: this.page.getByText(role, { exact: true }) });
  await h.presence(this, row, Boolean(negated), {
    message: (not) => (not ? `The members of the space still list "${name}"${role ? ` as "${role}"` : ''}.` : `The members of the space do not list "${name}"${role ? ` as "${role}"` : ''}.`),
    found: async () => `the rows ${h.quoted(await h.rowNames(panel))}`,
    hint: negated ? 'remove it first: When I remove "…" from the members of the space' : 'add it first: When I add "…" to the members of the space as "…"',
  });
});

/**
 * Remove a group or a person from the members of the space open now, through its "Member actions" menu, and confirm.
 *
 * Example #1: When I remove "Everyone" from the members of the space
 * Example #2: When I remove "member" from the members of the space
 * Example #3: And we remove "Writers" from the members of the space
 * Example #4: When remove "Everyone" from the members of the space
 * Example #5: When I remove "Readers" from the members of the space
 */
When(/^(?:I |we )*remove "([^"]*)" from the members of the space$/, async function (name) {
  const settings = await openSpaceSettings(this, 'Members');
  const panel = settings.getByRole('tabpanel', { name: 'Members', exact: true });
  await h.tableDrawn(this, panel);
  await h.menuChoice(this, panel.getByRole('button', { name: `Member actions for ${name}`, exact: true }), 'Remove space member', `actions menu of "${name}"`);
  const box = await h.openDialog(this, 'Remove space member');
  await h.press(this, box, 'Remove');
  await h.gone(this, h.dialog(this, 'Remove space member'), { message: 'The removal was not confirmed.' }, 'page');
  await this.smartSettle();
});

/**
 * Move the space open now to the trash, from the "Settings" tab of its settings ("Delete space", then the dialog's
 * "Move to trash"). The space leaves the list of spaces; its pages go with it.
 *
 * Example #1: When I move the space to the trash
 * Example #2: And we move the space to the trash
 * Example #3: When move the space to the trash
 * Example #4: Then I move the space to the trash
 * Example #5: Given I move the space to the trash
 */
When(/^(?:I |we )*move the space to the trash$/, async function () {
  const settings = await openSpaceSettings(this, 'Settings');
  await h.press(this, settings.getByRole('tabpanel', { name: 'Settings', exact: true }), 'Delete', 'an account that is not an admin of the space may not delete it.');
  await h.confirm(this, 'Move this space to trash?', 'Move to trash');
  await h.reached(this, (url) => !/^\/s\//.test(url.pathname), { message: 'The space stayed open after it went to the trash.' });
});

/**
 * Delete a space for good from the trash of spaces (the workspace settings' "Spaces" page, its "Trash" view): its
 * "Permanently delete" action, then its name typed to confirm. Its pages, comments and members go with it.
 *
 * Example #1: When I delete the space "webship-test space" from the trash for good
 * Example #2: And we delete the space "Engineering" from the trash for good
 * Example #3: When delete the space "webship-test notes" from the trash for good
 * Example #4: When I delete the space "Docs" from the trash for good
 * Example #5: Then I delete the space "webship-test space" from the trash for good
 */
When(/^(?:I |we )*delete the space "([^"]*)" from the trash for good$/, async function (name) {
  const main = await openSpaceTrash(this);
  const actions = main.getByRole('button', { name: `Actions for ${name}`, exact: true });
  await h.shown(this, actions, {
    message: `The trash of spaces has no space "${name}".`,
    found: async () => `it holds ${h.quoted(await h.rowNames(main))}`,
    hint: 'move it to the trash first: When I move the space to the trash',
  }, 'page');
  await h.menuChoice(this, actions, 'Permanently delete', `actions of "${name}"`);
  const box = await h.openDialog(this, 'Are you sure you want to delete this space?');
  await h.fillLocator(this.page, box.getByRole('textbox', { name: 'Confirm space name', exact: true }), name, 'Confirm space name');
  await h.press(this, box, 'Confirm');
  await h.gone(this, h.dialog(this, 'Are you sure you want to delete this space?'), { message: 'The space was not deleted: the dialog stayed open.' }, 'page');
  await h.gone(this, actions, { message: `The trash still holds the space "${name}".` }, 'page');
});

/**
 * Opens the trash of spaces (the "Spaces" settings page, its "Trash" view) and returns the main part of the page.
 *
 * @param {object} world - The cucumber World.
 */
async function openSpaceTrash(world) {
  await h.openPage(world, 'settings/spaces');
  const main = world.page.getByRole('main');
  await h.chooseOption(world.page, main.getByRole('combobox', { name: 'Status', exact: true }), 'Trash', { world, name: 'Status', type: null });
  await h.shown(world, main.getByText(/^Spaces in trash/), { message: 'The trash of spaces did not open.', found: async () => h.headings(world) }, 'page');
  await h.tableDrawn(world, main);
  return main;
}

/**
 * The trash of spaces (the "Spaces" settings page, its "Trash" view) holds a space, or does not.
 *
 * Example #1: Then the trash of spaces should hold "webship-test space"
 * Example #2: Then the trash of spaces should not hold "webship-test space"
 * Example #3: And the trash of spaces should hold "Engineering"
 * Example #4: Then the trash of spaces should not hold "Handbook"
 * Example #5: Then the trash of spaces should hold "Docs"
 */
Then(/^the trash of spaces should( not)? hold "([^"]*)"$/, async function (negated, name) {
  const main = await openSpaceTrash(this);
  await h.presence(this, main.getByRole('button', { name: `Actions for ${name}`, exact: true }), Boolean(negated), {
    message: (not) => (not ? `The trash of spaces still holds "${name}".` : `The trash of spaces holds no space "${name}".`),
    found: async () => `it holds ${h.quoted(await h.rowNames(main))}`,
    hint: negated ? 'delete it for good first: When I delete the space "…" from the trash for good' : 'move it to the trash first: When I move the space to the trash',
  });
});
