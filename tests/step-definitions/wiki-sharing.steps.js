/**
 * @file Sharing a page to the web: the "Share" dialog's "Publish" tab, the public link, and what a visitor sees.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./wiki-helpers');

/** Opens the "Share" dialog of the page open now on its "Publish" tab, and returns it. */
async function openShare(world) {
  let box = h.dialog(world, 'Share');
  if (!(await box.count())) {
    await h.press(world, world.page.getByRole('main'), 'Share', 'open a page first: When I open the page "…"');
    box = await h.openDialog(world, 'Share');
  }
  const tab = box.getByRole('tab', { name: 'Publish', exact: true });
  await h.clickLocator(world.page, tab, 'Publish', { world });
  await h.shown(world, box.getByRole('tabpanel', { name: 'Publish', exact: true }).getByRole('switch'), { message: 'The "Publish" tab shows no switch.' }, 'step');
  return box.first();
}

/** Closes the "Share" dialog. */
async function closeShare(world, box) {
  await h.press(world, box, 'Close');
  await h.gone(world, h.dialog(world, 'Share'), { message: 'The "Share" dialog did not close.' });
}

/**
 * Share the page open now to the web, or stop sharing it: the "Share to web" switch of its "Share" dialog ("Publish"
 * tab). Once shared, the dialog shows the public link, which the scenario keeps for "I open the public link of the
 * page"; the dialog is closed again.
 *
 * Example #1: When I share the page to the web
 * Example #2: When I stop sharing the page to the web
 * Example #3: And we share the page to the web
 * Example #4: When stop sharing the page to the web
 * Example #5: Then I share the page to the web
 */
When(/^(?:I |we )*(share|stop sharing) the page to the web$/, async function (action) {
  const box = await openShare(this);
  const tab = box.getByRole('tabpanel', { name: 'Publish', exact: true });
  const wanted = action === 'share';
  await h.setChecked(tab.getByRole('switch').first(), wanted, { timeout: h.waitBudget(this, 'step') });
  const link = tab.getByRole('textbox');
  if (wanted) {
    await h.shown(this, link, { message: 'The page was shared, but the dialog shows no public link.', found: async () => `it says ${h.quoted(await h.visibleTexts(tab.locator('p')))}` }, 'page');
    this.__wikiShareLink = await link.first().inputValue();
  } else {
    await h.gone(this, link, { message: 'The dialog still shows the public link after sharing stopped.' }, 'page');
  }
  await closeShare(this, box);
});

/**
 * The page open now is shared to the web, or is not (its "Share" dialog says so; the dialog is closed again).
 *
 * Example #1: Then the page should be shared to the web
 * Example #2: Then the page should not be shared to the web
 * Example #3: And the page should be shared to the web
 * Example #4: Then the page should not be shared to the web
 * Example #5: Then the page should be shared to the web
 */
Then(/^the page should( not)? be shared to the web$/, async function (negated) {
  const box = await openShare(this);
  const tab = box.getByRole('tabpanel', { name: 'Publish', exact: true });
  await h.presence(this, tab.getByText('Shared to web', { exact: true }), Boolean(negated), {
    message: (not) => (not ? 'The page is shared to the web.' : 'The page is not shared to the web.'),
    found: async () => `the dialog says ${h.quoted(await h.visibleTexts(tab.locator('p')))}`,
    hint: negated ? 'stop sharing it first: When I stop sharing the page to the web' : 'share it first: When I share the page to the web',
  }, 'step');
  await closeShare(this, box);
});

/**
 * Open the public link of the page this scenario shared to the web (as a visitor, when the session was closed
 * first): the shared page shows.
 *
 * Example #1: When I open the public link of the page
 * Example #2: And we open the public link of the page
 * Example #3: When open the public link of the page
 * Example #4: Given I open the public link of the page
 * Example #5: Then I open the public link of the page
 */
When(/^(?:I |we )*open the public link of the page$/, async function () {
  if (!this.__wikiShareLink) {
    throw h.failure(this.page, 'This scenario shared no page to the web, so there is no public link to open.', {
      hint: 'share it first: When I share the page to the web',
    });
  }
  await h.gotoUrl(this.page, this.__wikiShareLink);
  await this.smartSettle();
});

/**
 * The page the browser shows is the public view of a shared page (no sign-in, its own page tree), or is not (the
 * public link leads nowhere once sharing stopped).
 *
 * Example #1: Then I should see the shared page "webship-test page"
 * Example #2: Then I should not see the shared page "webship-test page"
 * Example #3: And we should see the shared page "Getting started"
 * Example #4: Then should see the shared page "webship-test page"
 * Example #5: Then I should not see the shared page "Getting started"
 */
Then(/^(?:I |we )*should( not)? see the shared page "([^"]*)"$/, async function (negated, title) {
  const main = this.page.getByRole('main');
  const heading = main.getByRole('heading', { level: 1, name: title, exact: true });
  await h.presence(this, heading, Boolean(negated), {
    message: (not) => (not ? `The public link still shows the page "${title}".` : `The public link does not show the page "${title}".`),
    found: async () => `the page ${this.page.url()} shows ${await h.headings(this)}`,
    hint: negated ? 'stop sharing it first: When I stop sharing the page to the web' : 'share it first: When I share the page to the web',
  }, 'page');
});
