/**
 * @file Pages: the page tree of a space, making pages and sub-pages, their title and content, the breadcrumb, the
 * page actions (favourites, history, moving to another space), and the trash of a space.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./wiki-helpers');

/**
 * Make a page in the space open now with the sidebar's "New page" button and give it a title. The new page opens
 * and the page tree shows it.
 *
 * Example #1: When I create the page "webship-test page"
 * Example #2: When I create the page "Meeting notes"
 * Example #3: And we create the page "webship-test draft"
 * Example #4: When create the page "Onboarding"
 * Example #5: When I create the page "webship-test page"
 */
When(/^(?:I |we )*create the page "([^"]*)"$/, async function (title) {
  await h.inSpace(this);
  const before = this.page.url();
  await h.press(this, h.spaceNav(this), 'New page', 'an account that may only read the space cannot make pages.');
  await h.reached(this, (url) => url.href !== before && /\/p\//.test(url.pathname), { message: 'No new page opened.' });
  await h.giveTitle(this, title);
});

/**
 * Make a page under another page of the tree (its "Create subpage" button, shown on hover) and give it a title.
 *
 * Example #1: When I create the page "webship-test child" under "Getting started"
 * Example #2: When I create the page "Linux" under "Install"
 * Example #3: And we create the page "webship-test child" under "webship-test page"
 * Example #4: When create the page "Step two" under "Getting started"
 * Example #5: When I create the page "Details" under "Release notes"
 */
When(/^(?:I |we )*create the page "([^"]*)" under "([^"]*)"$/, async function (title, parent) {
  await h.inSpace(this);
  const item = h.treeItem(this, parent);
  await h.shown(this, item, {
    message: `The page tree has no page "${parent}".`,
    found: async () => `the tree shows ${h.quoted(await h.treeTitles(this))}`,
    hint: 'a page under another shows once that one is expanded: When I expand the page "…" in the page tree',
  }, 'page');
  const before = this.page.url();
  await item.hover({ timeout: h.waitBudget(this, 'lookup') });
  const add = item.getByRole('button', { name: new RegExp(`^Create subpage of ${h.escape(parent)}$`, 'i') });
  await h.clickLocator(this.page, add, `Create subpage of ${parent}`, { world: this, hint: 'an account that may only read the space cannot make pages.' });
  await h.reached(this, (url) => url.href !== before && /\/p\//.test(url.pathname), { message: `No new page opened under "${parent}".` });
  await h.giveTitle(this, title);
});

/**
 * Open a page of the tree of the space open now, by its title (a page under a collapsed page shows once its parent
 * is expanded).
 *
 * Example #1: When I open the page "Getting started"
 * Example #2: When I open the page "Install"
 * Example #3: And we open the page "Release notes"
 * Example #4: When open the page "webship-test page"
 * Example #5: Given I open the page "Getting started"
 */
When(/^(?:I |we )*open the page "([^"]*)"$/, async function (title) {
  await h.openTreePage(this, title);
});

/**
 * Expand a page of the tree, so the pages under it show.
 *
 * Example #1: When I expand the page "Getting started" in the page tree
 * Example #2: And we expand the page "webship-test page" in the page tree
 * Example #3: When expand the page "Install" in the page tree
 * Example #4: When I expand the page "Release notes" in the page tree
 * Example #5: Given I expand the page "Getting started" in the page tree
 */
When(/^(?:I |we )*expand the page "([^"]*)" in the page tree$/, async function (title) {
  await h.inSpace(this);
  const item = h.treeItem(this, title);
  await h.shown(this, item, {
    message: `The page tree has no page "${title}".`,
    found: async () => `the tree shows ${h.quoted(await h.treeTitles(this))}`,
  }, 'page');
  if ((await item.getAttribute('aria-expanded')) === 'true') return;
  const toggle = item.getByRole('button', { name: 'Expand', exact: true });
  await h.shown(this, toggle, { message: `The page "${title}" has no pages under it to show.` });
  await h.clickLocator(this.page, toggle, 'Expand', { world: this });
  await h.shown(this, h.tree(this).locator(`[role="treeitem"][aria-expanded="true"]`).filter({ has: this.page.getByText(title, { exact: true }) }), {
    message: `The page "${title}" did not expand.`,
  }, 'step');
});

/**
 * The page tree of the space open now shows a page by its title, or does not.
 *
 * Example #1: Then the page tree should show "Getting started"
 * Example #2: Then the page tree should not show "webship-test page"
 * Example #3: And the page tree should show "Install"
 * Example #4: Then the page tree should show "Release notes"
 * Example #5: Then the page tree should not show "Old notes"
 */
Then(/^the page tree should( not)? show "([^"]*)"$/, async function (negated, title) {
  await h.inSpace(this);
  await h.presence(this, h.treeItem(this, title), Boolean(negated), {
    message: (not) => (not ? `The page tree still shows "${title}".` : `The page tree does not show "${title}".`),
    found: async () => `the tree shows ${h.quoted(await h.treeTitles(this))}`,
    hint: negated ? 'move it to the trash first: When I move the page to the trash' : 'a page under another shows once that one is expanded: When I expand the page "…" in the page tree',
  }, 'page');
});

/**
 * Change the title of the page open now, typed as a person types; the page tree shows the new title.
 *
 * Example #1: When I change the page title to "webship-test renamed"
 * Example #2: And we change the page title to "Meeting notes"
 * Example #3: When change the page title to "webship-test page"
 * Example #4: When I change the page title to "Onboarding guide"
 * Example #5: Then I change the page title to "webship-test renamed"
 */
When(/^(?:I |we )*change the page title to "([^"]*)"$/, async function (title) {
  await h.giveTitle(this, title);
});

/**
 * The title of the page open now (its first heading: the editor's title, or a shared page's), whole.
 *
 * Example #1: Then the page title should be "Getting started"
 * Example #2: Then the page title should be "webship-test renamed"
 * Example #3: And the page title should be "Install"
 * Example #4: Then the page title should not be "Untitled"
 * Example #5: Then the page title should be "Release notes"
 */
Then(/^the page title should( not)? be "([^"]*)"$/, async function (negated, title) {
  const heading = this.page.getByRole('main').getByRole('heading', { level: 1, name: title, exact: true });
  await h.presence(this, heading, Boolean(negated), {
    message: (not) => (not ? `The page title is "${title}".` : `The page title is not "${title}".`),
    found: async () => `the page shows ${h.quoted(await h.visibleTexts(this.page.getByRole('main').getByRole('heading', { level: 1 })))}`,
  }, 'page');
});

/**
 * Add a paragraph at the end of the content of the page open now, typed as a person types (once the editor takes
 * typing: it shows a page read-only until its live copy is in step with the server).
 *
 * Example #1: When I add the paragraph "Hello from a test." to the page content
 * Example #2: And we add the paragraph "Second line." to the page content
 * Example #3: When add the paragraph "The team meets on Monday." to the page content
 * Example #4: When I add the paragraph "webship-test words" to the page content
 * Example #5: Then I add the paragraph "One more line." to the page content
 */
When(/^(?:I |we )*add the paragraph "([^"]*)" to the page content$/, async function (text) {
  const box = h.contentBox(this, true);
  await h.typeAtEnd(this, [text], box.getByRole('paragraph').filter({ hasText: text }), `the paragraph "${text}"`);
});

/**
 * Add a heading (level 2, 3 or 4; 2 when not given) at the end of the page content, typed as a person does with the
 * editor's Markdown shortcut ("## ").
 *
 * Example #1: When I add the heading "Next steps" to the page content
 * Example #2: When I add the level 3 heading "Details" to the page content
 * Example #3: And we add the heading "webship-test section" to the page content
 * Example #4: When add the level 2 heading "Summary" to the page content
 * Example #5: When I add the level 4 heading "Notes" to the page content
 */
When(/^(?:I |we )*add the (?:level ([234]) )?heading "([^"]*)" to the page content$/, async function (level, text) {
  const n = Number(level || 2);
  const box = h.contentBox(this, true);
  await h.typeAtEnd(this, [`${'#'.repeat(n)} ${text}`], box.getByRole('heading', { level: n, name: new RegExp(`^${h.escape(text)}`) }), `the heading "${text}"`, 1);
});

/**
 * Add a bulleted list at the end of the page content, its items separated by commas, typed as a person does with the
 * editor's Markdown shortcut ("- "); an empty item ends the list.
 *
 * Example #1: When I add the list "apples, pears, plums" to the page content
 * Example #2: And we add the list "one, two" to the page content
 * Example #3: When add the list "read the guide, install the tools" to the page content
 * Example #4: When I add the list "webship-test item" to the page content
 * Example #5: Then I add the list "first, second, third" to the page content
 */
When(/^(?:I |we )*add the list "([^"]*)" to the page content$/, async function (items) {
  const list = items.split(',').map((t) => t.trim()).filter(Boolean);
  const box = h.contentBox(this, true);
  const last = list[list.length - 1];
  const lines = list.map((t, i) => (i ? t : `- ${t}`));
  await h.typeAtEnd(this, lines, box.getByRole('list').getByRole('listitem').filter({ hasText: last }), `the list "${items}"`, 2);
});

/**
 * The content of the page open now shows a text, or does not (the editor's text, a shared page's too).
 *
 * Example #1: Then the page content should show "Welcome to the handbook."
 * Example #2: Then the page content should not show "webship-test words"
 * Example #3: And the page content should show "Hello from a test."
 * Example #4: Then the page content should show "Install the tools"
 * Example #5: Then the page content should not show "Lorem"
 */
Then(/^the page content should( not)? show "([^"]*)"$/, async function (negated, text) {
  const main = this.page.getByRole('main');
  const content = h.contentBox(this).or(main.getByRole('textbox').filter({ hasNot: this.page.getByRole('heading', { level: 1 }) }));
  await h.shown(this, content, { message: 'No page is open: there is no page content.', found: async () => h.headings(this) }, 'page');
  await h.presence(this, content.filter({ hasText: text }), Boolean(negated), {
    message: (not) => (not ? `The page content still shows "${text}".` : `The page content does not show "${text}".`),
    found: async () => `it shows "${h.excerpt(h.clean(await content.first().innerText()), 160)}"`,
  }, 'page');
});

/**
 * The content of the page open now shows a heading (any level below the title), or does not.
 *
 * Example #1: Then the page content should show the heading "First steps"
 * Example #2: Then the page content should not show the heading "Old section"
 * Example #3: And the page content should show the heading "Next steps"
 * Example #4: Then the page content should show the heading "webship-test section"
 * Example #5: Then the page content should show the heading "Details"
 */
Then(/^the page content should( not)? show the heading "([^"]*)"$/, async function (negated, text) {
  const content = h.contentBox(this);
  await h.shown(this, content, { message: 'No page is open: there is no page content.', found: async () => h.headings(this) }, 'page');
  await h.presence(this, content.getByRole('heading', { name: new RegExp(`^${h.escape(text)}`) }), Boolean(negated), {
    message: (not) => (not ? `The page content still shows the heading "${text}".` : `The page content shows no heading "${text}".`),
    found: async () => `its headings ${h.quoted(await h.visibleTexts(content.first().getByRole('heading')))}`,
  }, 'page');
});

/**
 * The app has stored the content of the page open now with a text (what a reader who opens the page afresh, or a
 * visitor of its public link, sees): the editor sends what is typed to the app as it is typed, and the app stores it
 * a few seconds later. The step reads the stored page from the app's API every few seconds
 * (worldParameters.wiki.pollEvery) until it holds the text.
 *
 * Example #1: Then the app should have stored "Seen by visitors." in the page
 * Example #2: And the app should have stored "Hello from a test." in the page
 * Example #3: Then the app should have stored "webship-test words" in the page
 * Example #4: Then the app should have stored "A first version." in the page
 * Example #5: Then the app should have stored "Second line." in the page
 */
Then(/^the app should have stored "([^"]*)" in the page$/, async function (text) {
  const slugId = h.pageSlugId(this);
  if (!slugId) throw h.failure(this.page, 'No page is open.', { hint: 'open a page first: When I open the page "…"' });
  const read = async () => {
    const page = await h.api(this, 'pages/info', { pageId: slugId });
    return JSON.stringify((page && page.content) || '');
  };
  await h.eventually(this, h.throttled(this, read), (stored) => typeof stored === 'string' && stored.includes(text), {
    timeout: h.waitBudget(this, 'page'),
    message: `The app has not stored "${text}" in the page.`,
    found: (stored) => (stored ? `it stored ${stored.length} characters without it` : 'nothing yet'),
    hint: 'type it first: When I add the paragraph "…" to the page content',
  });
});

/**
 * The breadcrumb of the page open now reads the titles from the top page down to it, separated by "/".
 *
 * Example #1: Then the breadcrumb should read "Getting started / Install"
 * Example #2: Then the breadcrumb should read "Release notes"
 * Example #3: And the breadcrumb should read "webship-test page / webship-test child"
 * Example #4: Then the breadcrumb should read "Getting started"
 * Example #5: Then the breadcrumb should read "Install / Linux"
 */
Then(/^the breadcrumb should read "([^"]*)"$/, async function (path) {
  const wanted = path.split('/').map((t) => t.trim()).filter(Boolean).join(' / ');
  const crumbs = this.page.getByRole('navigation', { name: 'Breadcrumb', exact: true });
  await h.shown(this, crumbs, { message: 'The page has no breadcrumb.', found: async () => h.headings(this) }, 'page');
  await h.eventually(this, async () => (await h.visibleTexts(crumbs.first().getByRole('link'))).join(' / '), (read) => read === wanted, {
    message: `The breadcrumb does not read "${wanted}".`,
    found: (read) => `it reads "${read}"`,
    hint: 'a page made under another shows that one first.',
  });
});

/**
 * Choose an item of the "Page actions" menu of the page open now ("Add to favorites", "Page history", "Full
 * width", …).
 *
 * Example #1: When I choose "Add to favorites" from the page actions
 * Example #2: When I choose "Remove from favorites" from the page actions
 * Example #3: And we choose "Page history" from the page actions
 * Example #4: When choose "Full width" from the page actions
 * Example #5: When I choose "Copy link" from the page actions
 */
When(/^(?:I |we )*choose "([^"]*)" from the page actions$/, async function (item) {
  await h.menuChoice(this, this.page.getByRole('main').getByRole('button', { name: 'Page actions', exact: true }), item, 'page actions');
  await this.smartSettle();
});

/**
 * The "Favorites" page lists a page by its title, or does not.
 *
 * Example #1: Then the favorites should list "Getting started"
 * Example #2: Then the favorites should not list "Getting started"
 * Example #3: And the favorites should list "webship-test page"
 * Example #4: Then the favorites should not list "Release notes"
 * Example #5: Then the favorites should list "Install"
 */
Then(/^the favorites should( not)? list "([^"]*)"$/, async function (negated, title) {
  await h.openPage(this, 'favorites');
  const main = this.page.getByRole('main');
  await h.shown(this, main.getByRole('heading', { name: 'Favorites', exact: true }), { message: 'The favorites page did not open.' }, 'page');
  await h.presence(this, main.getByRole('link').filter({ hasText: new RegExp(`(^|\\s)${h.escape(title)}(\\s|$)`) }), Boolean(negated), {
    message: (not) => (not ? `The favorites still list "${title}".` : `The favorites do not list "${title}".`),
    found: async () => `they list ${h.quoted(await h.visibleTexts(main.getByRole('link')))}`,
    hint: negated ? 'take it away first: When I choose "Remove from favorites" from the page actions' : 'add it first: When I choose "Add to favorites" from the page actions',
  }, 'page');
});

/**
 * The versions of the page open now that the app has saved, by the display names of their authors, read from the
 * app's own API with the browser's session (what the "Page history" dialog lists).
 *
 * @param {object} world - The cucumber World.
 * @returns {Promise<string[]>}
 */
async function savedVersions(world) {
  const slugId = h.pageSlugId(world);
  if (!slugId) return [];
  const data = await h.api(world, 'pages/history', { pageId: slugId, limit: 50 });
  return ((data && data.items) || []).map((v) => String((v.lastUpdatedBy && v.lastUpdatedBy.name) || ''));
}

/**
 * The history of the page open now (its "Page history" dialog, from the page actions) lists a version saved by an
 * account (its display name), or does not; the dialog is closed again. The app saves a page's first version about a
 * minute after an edit is stored: "within N seconds" first waits that long at most for the app to have saved one
 * (read from its API every few seconds, worldParameters.wiki.pollEvery), then reads the dialog.
 *
 * Example #1: Then the page history should list a version by "administrator" within 120 seconds
 * Example #2: And the page history should list a version by "member"
 * Example #3: Then the page history should not list a version by "member"
 * Example #4: Then the page history should list a version by "administrator"
 * Example #5: Then the page history should not list a version by "editor"
 */
Then(/^the page history should( not)? list a version by "([^"]*)"(?: within (\d+) seconds?)?$/, h.OWN_LENGTH, async function (negated, name, seconds) {
  if (seconds && !negated) {
    // One read of the API every few seconds, not at eventually()'s own pace (webship/webship-js#802).
    await h.eventually(this, h.throttled(this, () => savedVersions(this)), (names) => names.includes(name), {
      timeout: Number(seconds) * 1000,
      message: `The app saved no version of the page by "${name}" within ${seconds} seconds.`,
      found: (names) => (names && names.length ? `the versions by ${h.quoted(names)}` : 'no version yet'),
      hint: 'a version is saved about a minute after an edit reaches the app; give the step more seconds on a slow machine.',
    });
  }
  await h.withinTimeLimit(h.waitBudget(this, 'page'), 'The page history', async () => {
    await h.menuChoice(this, this.page.getByRole('main').getByRole('button', { name: 'Page actions', exact: true }), 'Page history', 'page actions');
    const box = await h.openDialog(this, 'Page history');
    const versions = box.getByRole('navigation').getByRole('button').filter({ hasNotText: /^(Cancel|Restore)$/ }).filter({ hasNot: this.page.locator('[aria-label^="Version actions"]') });
    await h.shown(this, versions.or(box.getByText(/no (page )?history/i)), { message: 'The page history shows nothing yet.' }, 'page');
    await h.presence(this, versions.filter({ has: this.page.getByText(name, { exact: true }) }), Boolean(negated), {
      message: (not) => (not ? `The page history lists a version by "${name}".` : `The page history lists no version by "${name}".`),
      found: async () => `the versions ${h.quoted((await h.visibleTexts(versions)).filter((t) => !/^Version actions/.test(t)))}`,
      hint: 'a version is saved about a minute after an edit: Then the page history should list a version by "…" within 150 seconds',
    }, 'page');
    await h.press(this, box, 'Close');
    await h.gone(this, h.dialog(this, 'Page history'), { message: 'The page history did not close.' });
  });
});

/**
 * Move the page open now to another space (the "Move" item of the page actions): the space is typed and picked from
 * the list the box offers.
 *
 * Example #1: When I move the page to the space "General"
 * Example #2: And we move the page to the space "Handbook"
 * Example #3: When move the page to the space "webship-test space"
 * Example #4: When I move the page to the space "Engineering"
 * Example #5: Then I move the page to the space "General"
 */
When(/^(?:I |we )*move the page to the space "([^"]*)"$/, async function (space) {
  await h.menuChoice(this, this.page.getByRole('main').getByRole('button', { name: 'Page actions', exact: true }), 'Move', 'page actions');
  const box = await h.openDialog(this, 'Move page');
  await h.chooseOption(this.page, box.getByRole('combobox', { name: 'Search for spaces', exact: true }), space, { world: this, name: 'Search for spaces', expect: false });
  await h.press(this, box, 'Move');
  await h.gone(this, h.dialog(this, 'Move page'), {
    message: `The page was not moved to "${space}": the dialog stayed open.`,
    found: async () => `the notices ${h.quoted(await h.notices(this))}`,
  }, 'page');
  await this.smartSettle();
});

/**
 * Move the page open now to the trash of its space (the page actions' "Move to trash", then the dialog's "Move to
 * trash"). The page leaves the page tree; the trash keeps it for 30 days.
 *
 * Example #1: When I move the page to the trash
 * Example #2: And we move the page to the trash
 * Example #3: When move the page to the trash
 * Example #4: Then I move the page to the trash
 * Example #5: Given I move the page to the trash
 */
When(/^(?:I |we )*move the page to the trash$/, async function () {
  const title = h.clean(await this.page.getByRole('main').getByRole('heading', { level: 1 }).first().innerText());
  await h.menuChoice(this, this.page.getByRole('main').getByRole('button', { name: 'Page actions', exact: true }), 'Move to trash', 'page actions');
  await h.confirm(this, 'Move this page to trash?', 'Move to trash');
  await h.gone(this, h.treeItem(this, title), { message: `The page tree still shows "${title}" after it went to the trash.` }, 'page');
});

/**
 * Opens the trash of the space open now (its "Space menu", "Trash") and returns the main part of the page.
 *
 * @param {object} world - The cucumber World.
 */
async function openTrash(world) {
  if (!/\/trash$/.test(new URL(world.page.url()).pathname)) {
    await h.inSpace(world);
    await h.menuChoice(world, h.spaceNav(world).getByRole('button', { name: 'Space menu', exact: true }), 'Trash', 'space menu');
    await h.reached(world, /\/trash$/, { message: 'The trash of the space did not open.' });
  }
  const main = world.page.getByRole('main');
  await h.shown(world, main.getByRole('heading', { name: 'Trash', exact: true }), { message: 'The trash of the space did not open.' }, 'page');
  await h.tableDrawn(world, main);
  return main;
}

/**
 * Open the trash of the space open now (its "Space menu", "Trash").
 *
 * Example #1: When I open the trash of the space
 * Example #2: And we open the trash of the space
 * Example #3: When open the trash of the space
 * Example #4: Given I open the trash of the space
 * Example #5: Then I open the trash of the space
 */
When(/^(?:I |we )*open the trash of the space$/, async function () {
  await openTrash(this);
});

/**
 * The trash of the space open now holds a page by its title, or does not.
 *
 * Example #1: Then the trash should hold "webship-test page"
 * Example #2: Then the trash should not hold "webship-test page"
 * Example #3: And the trash should hold "webship-test child"
 * Example #4: Then the trash should not hold "Getting started"
 * Example #5: Then the trash should hold "Old notes"
 */
Then(/^the trash should( not)? hold "([^"]*)"$/, async function (negated, title) {
  const main = await openTrash(this);
  await h.presence(this, h.rows(main).filter({ has: this.page.getByRole('cell', { name: title, exact: true }) }), Boolean(negated), {
    message: (not) => (not ? `The trash still holds "${title}".` : `The trash holds no page "${title}".`),
    found: async () => `it holds ${h.quoted(await h.rowNames(main))}`,
    hint: negated ? 'restore it or delete it for good first.' : 'move it to the trash first: When I move the page to the trash',
  });
});

/**
 * Restore a page from the trash of the space open now (its row's "Page actions", "Restore", then the dialog's
 * "Restore"): the page goes back to the page tree with the pages under it.
 *
 * Example #1: When I restore the page "webship-test page" from the trash
 * Example #2: And we restore the page "webship-test child" from the trash
 * Example #3: When restore the page "Old notes" from the trash
 * Example #4: When I restore the page "webship-test page" from the trash
 * Example #5: Then I restore the page "Meeting notes" from the trash
 */
When(/^(?:I |we )*restore the page "([^"]*)" from the trash$/, async function (title) {
  await trashAction(this, title, 'Restore', 'Restore page', 'Restore');
  await h.shown(this, h.treeItem(this, title), {
    message: `The page tree does not show "${title}" after it was restored.`,
    found: async () => `the tree shows ${h.quoted(await h.treeTitles(this))}`,
  }, 'page');
});

/**
 * Delete a page for good from the trash of the space open now (its row's "Page actions", "Delete", then the
 * dialog's button): its comments, history and the pages under it go with it.
 *
 * Example #1: When I delete the page "webship-test page" from the trash for good
 * Example #2: And we delete the page "webship-test child" from the trash for good
 * Example #3: When delete the page "Old notes" from the trash for good
 * Example #4: When I delete the page "webship-test renamed" from the trash for good
 * Example #5: Then I delete the page "Meeting notes" from the trash for good
 */
When(/^(?:I |we )*delete the page "([^"]*)" from the trash for good$/, async function (title) {
  await trashAction(this, title, 'Delete', null, 'Delete');
});

/**
 * Runs an action of a page's row of the trash and confirms its dialog; the row goes.
 *
 * @param {object} world - The cucumber World.
 * @param {string} title - The page.
 * @param {string} item - The item of the row's menu.
 * @param {string|null} heading - The dialog's heading (null: the dialog open after the item).
 * @param {string} button - The dialog's button.
 */
async function trashAction(world, title, item, heading, button) {
  const main = await openTrash(world);
  const row = h.rows(main).filter({ has: world.page.getByRole('cell', { name: title, exact: true }) });
  await h.shown(world, row, {
    message: `The trash holds no page "${title}".`,
    found: async () => `it holds ${h.quoted(await h.rowNames(main))}`,
    hint: 'move it to the trash first: When I move the page to the trash',
  }, 'page');
  await h.menuChoice(world, row.getByRole('button', { name: 'Page actions', exact: true }), item, `actions of "${title}"`);
  const box = heading ? await h.openDialog(world, heading) : h.dialog(world).last();
  await h.shown(world, box, { message: `No dialog opened to ${item.toLowerCase()} "${title}".` }, 'step');
  await h.press(world, box, button);
  await h.gone(world, row, { message: `The trash still holds "${title}".`, found: async () => `the notices ${h.quoted(await h.notices(world))}` }, 'page');
  await world.smartSettle();
}
