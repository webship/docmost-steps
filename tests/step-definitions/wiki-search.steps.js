/**
 * @file The search: the header's "Search" dialog, its count of results and the pages it finds.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./wiki-helpers');

/** The search dialog (the header's "Search" button opens it). */
function searchDialog(world) {
  return world.page.getByRole('dialog').filter({ visible: true }).filter({ has: world.page.getByRole('textbox', { name: 'Search', exact: true }) });
}

/**
 * Search the wiki's pages from the header's "Search" button: the words are typed into the search dialog and the
 * step waits for its count of results.
 *
 * Example #1: When I search the pages for "Getting started"
 * Example #2: When I search the pages for "handbook"
 * Example #3: And we search the pages for "install"
 * Example #4: When search the pages for "zzqqxx-nothing"
 * Example #5: When I search the pages for "Release"
 */
When(/^(?:I |we )*search the pages for "([^"]*)"$/, async function (words) {
  let box = searchDialog(this);
  if (!(await box.count())) {
    const button = this.page.getByRole('banner').getByRole('button', { name: /^Search/ });
    await h.shown(this, button, { message: 'The page has no "Search" button in its header.', found: async () => h.headings(this), hint: 'log in first: When I log in as "…"' }, 'page');
    await h.clickLocator(this.page, button, 'Search', { world: this });
    box = searchDialog(this);
    await h.shown(this, box, { message: 'The search dialog did not open.' }, 'step');
  }
  await h.typeLocator(this.page, box.first().getByRole('textbox', { name: 'Search', exact: true }), words, { world: this, name: 'Search', leave: null });
  await h.shown(this, box.first().getByRole('status').filter({ hasText: /result|No results/ }), {
    message: `The search for "${words}" gave no answer.`,
    found: async () => `the dialog says "${h.excerpt(h.clean(await box.first().innerText()), 120)}"`,
  }, 'page');
});

/**
 * The open search dialog finds a page by its title (a result link starts with it), or does not; or finds nothing
 * at all.
 *
 * Example #1: Then the search should find the page "Getting started"
 * Example #2: Then the search should not find the page "webship-test page"
 * Example #3: Then the search should find nothing
 * Example #4: And the search should find the page "Install"
 * Example #5: Then the search should find the page "Release notes"
 */
Then(/^the search should(?: find nothing|( not)? find the page "([^"]*)")$/, async function (negated, title) {
  const box = searchDialog(this);
  await h.shown(this, box, { message: 'No search is open.', hint: 'search first: When I search the pages for "…"' });
  const results = box.first().getByRole('link');
  const resultTitles = async () => h.quoted(await results.evaluateAll((els) => els.map((e) => (e.querySelector('p') || e).textContent.trim())));
  if (title === undefined || title === null) {
    await h.shown(this, box.first().getByRole('status').filter({ hasText: 'No results found' }), {
      message: 'The search found something.',
      found: async () => `it lists ${await resultTitles()}`,
    }, 'page');
    return;
  }
  const match = results.filter({ has: this.page.locator('p').filter({ hasText: new RegExp(`^${h.escape(title)}$`) }) });
  await h.presence(this, match, Boolean(negated), {
    message: (not) => (not ? `The search finds the page "${title}".` : `The search does not find the page "${title}".`),
    found: async () => `it lists ${await resultTitles()}`,
    hint: 'the search reads titles and text; a page made a moment ago is found once the app has indexed it.',
  }, 'page');
});

