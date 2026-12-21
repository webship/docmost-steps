/**
 * @file Comments of a page: its "Comments" panel, open and resolved comments, replies.
 */
const { When, Then } = require('@cucumber/cucumber');
const h = require('./wiki-helpers');

/** The comments panel of the page. */
function panel(world) {
  return world.page.getByRole('complementary', { name: 'Comments', exact: true });
}

/** Opens the comments panel of the page open now, when it is not open, and returns it. */
async function openComments(world) {
  const box = panel(world);
  if (!(await box.filter({ visible: true }).count())) {
    const button = world.page.getByRole('main').getByRole('button', { name: 'Comments', exact: true });
    await h.shown(world, button, { message: 'The page has no "Comments" button.', found: async () => h.headings(world), hint: 'open a page first: When I open the page "…"' }, 'page');
    await h.clickLocator(world.page, button, 'Comments', { world });
  }
  await h.shown(world, box.getByRole('tablist'), { message: 'The comments panel did not open.' }, 'step');
  return box;
}

/** A comment's card in the panel's open tab, by its text. */
function card(world, box, text) {
  return box.getByRole('tabpanel').locator(h.sel(world, 'comment')).filter({ has: world.page.getByRole('textbox', { name: 'Comment', exact: true }).filter({ hasText: text }) });
}

/** The texts of the comments of the panel's open tab, for a message. */
async function commentTexts(world, box) {
  return h.visibleTexts(box.getByRole('tabpanel').locator(h.sel(world, 'comment')).getByRole('textbox', { name: 'Comment', exact: true }).locator('p').filter({ hasNotText: /^Reply\.\.\.$/ }));
}

/** Opens a tab of the comments panel ("Open" or "Resolved"). */
async function commentTab(world, box, name) {
  const tab = box.getByRole('tab', { name: new RegExp(`^\\d+ ${name}$`) });
  await h.shown(world, tab, { message: `The comments panel has no tab "${name}".`, found: async () => `the tabs ${h.quoted(await h.visibleTexts(box.getByRole('tab')))}` });
  if ((await tab.getAttribute('aria-selected')) !== 'true') await h.clickLocator(world.page, tab, name, { world });
  await h.shown(world, box.getByRole('tabpanel', { name: new RegExp(`${name}$`) }), { message: `The "${name}" comments did not show.` }, 'step');
}

/**
 * Types a comment into a comment box (an editor of its own) as a person types, once it takes typing.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} box - The comment box.
 * @param {string} text - The comment.
 * @param {string} name - How the step names the box.
 */
async function typeComment(world, box, text, name) {
  await h.typeLocator(world.page, box.and(world.page.locator('[contenteditable="true"]')), text, { world, name, leave: null, expect: new RegExp(h.escape(text)) });
}

/**
 * Add a comment to the page open now, in the box at the foot of its "Comments" panel ("Add a comment..."), and send
 * it; the panel's open comments show it.
 *
 * Example #1: When I add the comment "webship-test comment"
 * Example #2: And we add the comment "Looks good to me."
 * Example #3: When add the comment "Please check the install steps."
 * Example #4: When I add the comment "webship-test question"
 * Example #5: Then I add the comment "Done."
 */
When(/^(?:I |we )*add the comment "([^"]*)"$/, async function (text) {
  const box = await openComments(this);
  await commentTab(this, box, 'Open');
  await typeComment(this, box.getByRole('textbox', { name: 'Add a comment...', exact: true }), text, 'Add a comment...');
  await h.press(this, box, 'Send comment');
  await h.shown(this, card(this, box, text), {
    message: `The comment "${text}" did not show after it was sent.`,
    found: async () => `the comments ${h.quoted(await commentTexts(this, box))}; the notices ${h.quoted(await h.notices(this))}`,
    hint: 'an account that may only read the space may still comment; check the app answers.',
  }, 'page');
});

/**
 * Reply to a comment of the page open now, in the reply box of its card, and send it with the card's "Save" button;
 * the card shows the reply.
 *
 * Example #1: When I reply "webship-test reply" to the comment "webship-test comment"
 * Example #2: And we reply "Thanks." to the comment "Looks good to me."
 * Example #3: When reply "Fixed now." to the comment "Please check the install steps."
 * Example #4: When I reply "webship-test answer" to the comment "webship-test question"
 * Example #5: Then I reply "Agreed." to the comment "webship-test comment"
 */
When(/^(?:I |we )*reply "([^"]*)" to the comment "([^"]*)"$/, async function (reply, text) {
  const box = await openComments(this);
  const item = card(this, box, text);
  await h.shown(this, item, { message: `There is no open comment "${text}".`, found: async () => `the comments ${h.quoted(await commentTexts(this, box))}` }, 'page');
  const replyBox = item.first().getByRole('textbox', { name: 'Comment', exact: true }).and(this.page.locator('[contenteditable="true"]'));
  await typeComment(this, replyBox, reply, 'Reply');
  const send = item.first().getByRole('button', { name: 'Save', exact: true });
  await h.clickLocator(this.page, send, 'Save', { world: this, hint: 'the reply box shows its "Save" button once it holds text.' });
  await h.shown(this, item.first().getByRole('textbox', { name: 'Comment', exact: true }).filter({ hasText: reply }).and(this.page.locator('[contenteditable="false"]')), {
    message: `The reply "${reply}" did not show under "${text}".`,
    found: async () => `the comments ${h.quoted(await commentTexts(this, box))}`,
  }, 'page');
});

/**
 * The open (or resolved) comments of the page open now show a comment, or do not.
 *
 * Example #1: Then the comments should show "webship-test comment"
 * Example #2: Then the comments should not show "webship-test comment"
 * Example #3: And the resolved comments should show "webship-test comment"
 * Example #4: Then the open comments should not show "webship-test comment"
 * Example #5: Then the comments should show "webship-test reply"
 */
Then(/^the (?:(open|resolved) )?comments should( not)? show "([^"]*)"$/, async function (which, negated, text) {
  const box = await openComments(this);
  await commentTab(this, box, which === 'resolved' ? 'Resolved' : 'Open');
  const match = box.getByRole('tabpanel').getByRole('textbox', { name: 'Comment', exact: true }).filter({ hasText: text });
  await h.presence(this, match, Boolean(negated), {
    message: (not) => (not ? `The ${which || 'open'} comments still show "${text}".` : `The ${which || 'open'} comments do not show "${text}".`),
    found: async () => `they show ${h.quoted(await commentTexts(this, box))}`,
  }, 'page');
});

/**
 * Resolve, reopen, or delete a comment of the page open now through its "Comment menu" (a deletion is confirmed in
 * its dialog). A resolved comment moves to the "Resolved" tab.
 *
 * Example #1: When I resolve the comment "webship-test comment"
 * Example #2: When I delete the comment "webship-test comment"
 * Example #3: And we resolve the comment "Looks good to me."
 * Example #4: When delete the comment "webship-test question"
 * Example #5: When I reopen the comment "webship-test comment"
 */
When(/^(?:I |we )*(resolve|reopen|delete) the comment "([^"]*)"$/, async function (action, text) {
  const box = await openComments(this);
  await commentTab(this, box, action === 'reopen' ? 'Resolved' : 'Open');
  const item = card(this, box, text);
  await h.shown(this, item, { message: `There is no comment "${text}" to ${action}.`, found: async () => `the comments ${h.quoted(await commentTexts(this, box))}` }, 'page');
  const label = { resolve: 'Resolve comment', reopen: 'Re-open comment', delete: 'Delete comment' }[action];
  // The menu of a comment shows on hover; the comment's own menu comes before the menus of its replies.
  const own = item.first().getByRole('textbox', { name: 'Comment', exact: true }).filter({ hasText: text }).first();
  await h.menuChoice(this, item.first().getByRole('button', { name: 'Comment menu', exact: true }).first(), label, `comment menu of "${text}"`, own);
  if (action === 'delete') await h.confirm(this, 'Are you sure you want to delete this comment?', 'Delete');
  await h.gone(this, card(this, box, text), { message: `The comment "${text}" is still in its tab after "${label}".`, found: async () => `the notices ${h.quoted(await h.notices(this))}` }, 'page');
});
