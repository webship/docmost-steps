/**
 * @file An account's preferences: its switches and its colour theme.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./wiki-helpers');

/** Opens the account's preferences page. */
async function openPreferences(world) {
  if (!/\/settings\/account\/preferences$/.test(new URL(world.page.url()).pathname)) await h.openPage(world, 'settings/account/preferences');
  await h.shown(world, world.page.getByRole('main').getByRole('heading', { name: 'Preferences', exact: true }), { message: 'The preferences page did not open.', found: async () => h.headings(world) }, 'page');
  return world.page.getByRole('main');
}

/** A switch of the preferences page by what it is named after ("Full page width" for "Toggle full page width"). */
function preferenceSwitch(main, name) {
  return main.getByRole('switch', { name: new RegExp(`^(Toggle )?${h.escape(name)}$`, 'i') });
}

/**
 * Turn a switch of the account's preferences on or off ("Full page width", "Fixed editor toolbar", "Page updates",
 * …); the app saves it at once.
 *
 * Example #1: When I turn on the preference "Full page width"
 * Example #2: When I turn off the preference "Full page width"
 * Example #3: And we turn on the preference "Fixed editor toolbar"
 * Example #4: When turn off the preference "Page updates"
 * Example #5: When I turn on the preference "Page updates"
 */
When(/^(?:I |we )*turn (on|off) the preference "([^"]*)"$/, async function (state, name) {
  const main = await openPreferences(this);
  const toggle = preferenceSwitch(main, name);
  await h.shown(this, toggle, { message: `The preferences have no switch "${name}".`, found: async () => `the switches ${h.quoted(await h.visibleTexts(main.getByRole('switch')))}` }, 'page');
  await h.setChecked(toggle.first(), state === 'on', { timeout: h.waitBudget(this, 'step') });
  await this.smartSettle();
});

/**
 * A switch of the account's preferences is on or off, read from the page drawn anew (what the app saved).
 *
 * Example #1: Then the preference "Full page width" should be on
 * Example #2: Then the preference "Full page width" should be off
 * Example #3: And the preference "Fixed editor toolbar" should be off
 * Example #4: Then the preference "Page updates" should be on
 * Example #5: Then the preference "Comment mentions" should be on
 */
Then(/^the preference "([^"]*)" should be (on|off)$/, async function (name, state) {
  await h.openPage(this, 'settings/account/preferences');
  const main = await openPreferences(this);
  const toggle = preferenceSwitch(main, name);
  await h.shown(this, toggle, { message: `The preferences have no switch "${name}".`, found: async () => `the switches ${h.quoted(await h.visibleTexts(main.getByRole('switch')))}` }, 'page');
  await h.eventually(this, () => toggle.first().isChecked(), (on) => on === (state === 'on'), {
    message: `The preference "${name}" is not ${state}.`,
    found: (on) => `it is ${on ? 'on' : 'off'}`,
    hint: `turn it ${state} first: When I turn ${state} the preference "${name}"`,
  });
});

/**
 * Choose the colour theme of the account's preferences ("Light", "Dark", "System settings"); the page is drawn in it
 * at once.
 *
 * Example #1: When I choose the "Dark" theme
 * Example #2: When I choose the "Light" theme
 * Example #3: And we choose the "Dark" theme
 * Example #4: When choose the "Light" theme
 * Example #5: Then I choose the "Dark" theme
 */
When(/^(?:I |we )*choose the "([^"]*)" theme$/, async function (theme) {
  const main = await openPreferences(this);
  await h.chooseOption(this.page, main.getByRole('combobox', { name: 'Select theme', exact: true }), theme, { world: this, name: 'Select theme', type: null });
  await this.smartSettle();
});

/**
 * The page is drawn in the dark or the light colour scheme (the scheme the app sets on the page's root element).
 *
 * Example #1: Then the page should be drawn in the dark scheme
 * Example #2: Then the page should be drawn in the light scheme
 * Example #3: And the page should be drawn in the dark scheme
 * Example #4: Then the page should be drawn in the light scheme
 * Example #5: Then the page should be drawn in the dark scheme
 */
Then(/^the page should be drawn in the (dark|light) scheme$/, async function (scheme) {
  await h.shown(this, this.page.locator(`html[data-mantine-color-scheme="${scheme}"]`), {
    message: `The page is not drawn in the ${scheme} scheme.`,
    found: async () => `the page's scheme is "${await this.page.locator('html').getAttribute('data-mantine-color-scheme')}"`,
    hint: `choose it first: When I choose the "${scheme === 'dark' ? 'Dark' : 'Light'}" theme`,
  }, 'step');
});
