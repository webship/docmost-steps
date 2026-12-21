/**
 * @file The helpers of the wiki steps: no step is defined here.
 *
 * Every wait takes its length from webship-js's waitBudget (worldParameters.timeouts, or the WEBSHIP_WAIT_* variables);
 * every fill, type and press goes through webship-js's own helpers (fillLocator, typeLocator, chooseOption,
 * clickLocator, setChecked); every failure goes through failure(), so it says what was looked for, what is there, the
 * page and the next step to try.
 *
 * The app names what a person reads: the space's sidebar is the "Space navigation", its pages the tree "Pages" with a
 * tree item per page and the buttons "Page menu for <title>" and "Create subpage of <title>"; a page's title and
 * content are the text boxes "Page title" and "Page content"; its dialogs are named by their heading; tables have a
 * row per item with an actions button ("Member actions for <name>", "Invite actions"). The few hooks of
 * tests/selectors/wiki.json (named selectors a project may set to its own) mark the parts that have no name: the
 * account menu of the header, the notices, a comment's card.
 */
const path = require('path');
const fs = require('fs');
const {
  waitBudget, eventually, clickLocator, fillLocator, typeLocator, chooseOption, oneVisible, failure, isTimeout, excerpt,
  gotoUrl, resolveUrl, ifShown, resolveUser, setChecked, sendRequest, withinTimeLimit, OWN_LENGTH,
} = require('webship-js/tests/step-definitions/webship');

/** The selector preset of this pack: names a project may set to its own selectors in worldParameters.selectors.css. */
const PRESET_FILE = path.join(__dirname, '..', 'selectors', 'wiki.json');
const PRESET = JSON.parse(fs.readFileSync(PRESET_FILE, 'utf8'));

/**
 * Adds the preset's names the project has not set itself (the project's own selectors win).
 *
 * @param {object} world - The cucumber World.
 */
function mergeSelectorPreset(world) {
  world.__selectorsCss = world.__selectorsCss || {};
  world.__selectorsXpath = world.__selectorsXpath || {};
  for (const [name, selector] of Object.entries(PRESET.css)) {
    if (!(name in world.__selectorsCss) && !(name in world.__selectorsXpath)) world.__selectorsCss[name] = selector;
  }
}

/**
 * A named selector of the registry, or the preset's.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - A name of tests/selectors/wiki.json, such as "notice".
 * @returns {string}
 */
function sel(world, name) {
  const css = world && world.__selectorsCss && world.__selectorsCss[name];
  return (typeof css === 'string' && css.trim()) ? css : PRESET.css[name];
}

/** The hint of a failure that names none: what to check first. */
const DEFAULT_HINT = 'open the page in a browser as the same account: it may need another account (a member sees less) or a step before this one.';

/** The settings of this pack (worldParameters.wiki). */
function settings(world) {
  return (world.parameters && world.parameters.wiki) || {};
}

/** Escapes a text for a regular expression. */
function escape(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Collapses white space. */
function clean(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

/**
 * Quotes a list of texts for a message: "a", "b", "c", at most eight of them, then how many more. A failure whose
 * Found line holds many quoted names stops a run (cucumber-js reads the frameless stack of a webship-js failure with
 * a parser whose time grows with every quote: webship/webship-js#800), and eight names are what a person reads.
 *
 * @param {string[]} list - The texts.
 * @returns {string}
 */
function quoted(list) {
  if (!list.length) return 'none';
  const shown = list.slice(0, 8).map((t) => `"${excerpt(t, 60)}"`).join(', ');
  return list.length > 8 ? `${shown} and ${list.length - 8} more` : shown;
}

/** The texts of the visible matches of a locator, white space collapsed, each once. */
async function visibleTexts(locator) {
  const texts = await locator.evaluateAll((els) => els
    .filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden')
    .map((e) => (e.getAttribute('aria-label') || e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim())
    .filter(Boolean));
  return [...new Set(texts)];
}

/** The headings of the page, for a message. */
async function headings(world) {
  return `the headings ${quoted(await visibleTexts(world.page.getByRole('heading')))}`;
}

/** The address of a page of the app. */
function appUrl(world, route) {
  return resolveUrl(world.parameters.launchUrl, `/${String(route).replace(/^\/+/, '')}`);
}

/**
 * Opens a page of the app and lets it settle.
 *
 * @param {object} world - The cucumber World.
 * @param {string} route - A path such as "spaces".
 */
async function openPage(world, route) {
  await gotoUrl(world.page, appUrl(world, route));
  await world.smartSettle();
}

/**
 * Waits for a locator to show, or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What must show.
 * @param {object} miss - { message, found (a function returning the text), hint }.
 * @param {string|number} [kind] - The wait length: 'lookup' (default), 'step', 'page', or a length in ms.
 */
async function shown(world, locator, miss, kind = 'lookup') {
  const timeout = typeof kind === 'number' ? kind : waitBudget(world, kind);
  try {
    await locator.filter({ visible: true }).first().waitFor({ state: 'visible', timeout });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : undefined,
      hint: miss.hint || DEFAULT_HINT,
    });
  }
}

/**
 * Waits for a locator to be gone (detached or hidden), or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What must go.
 * @param {object} miss - { message, found, hint }.
 * @param {string} [kind] - The wait length: 'step' (default).
 */
async function gone(world, locator, miss, kind = 'step') {
  try {
    await locator.filter({ visible: true }).first().waitFor({ state: 'hidden', timeout: waitBudget(world, kind) });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : undefined,
      hint: miss.hint || DEFAULT_HINT,
    });
  }
}

/**
 * Waits for a locator to show or to be gone, as a step's "( not)" says.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} locator - What must show (or go).
 * @param {boolean} negated - True: it must be gone.
 * @param {object} miss - { message, found, hint } of a miss either way; message may be a function of negated.
 * @param {string} [kind] - The wait length.
 */
async function presence(world, locator, negated, miss, kind = 'step') {
  const message = typeof miss.message === 'function' ? miss.message(negated) : miss.message;
  if (negated) await gone(world, locator, { ...miss, message }, kind);
  else await shown(world, locator, { ...miss, message }, kind);
}

/**
 * Waits until the page's address passes a test, or fails with a message of the step's own.
 *
 * @param {object} world - The cucumber World.
 * @param {RegExp|function} test - The address wanted.
 * @param {object} miss - { message, found, hint }.
 * @param {string} [kind] - The wait length: 'page' (default).
 */
async function reached(world, test, miss, kind = 'page') {
  try {
    await world.page.waitForURL(test, { timeout: waitBudget(world, kind), waitUntil: 'commit' });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    throw failure(world.page, miss.message, {
      found: miss.found ? await miss.found() : `the page ${world.page.url()}; ${await headings(world)}`,
      hint: miss.hint || DEFAULT_HINT,
    });
  }
  await world.smartSettle();
}

/**
 * Presses a button of a scope by its name, whole, or fails listing the buttons the scope offers.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator|import('playwright').Page} scope - Where the button is.
 * @param {string} name - Its name.
 * @param {string} [hint] - The hint of a failure.
 */
async function press(world, scope, name, hint) {
  const target = scope.getByRole('button', { name, exact: true });
  await shown(world, target, {
    message: `There is no button "${name}" here.`,
    found: async () => `the buttons ${quoted((await visibleTexts(scope.getByRole('button'))).filter((t) => t.length < 50))}`,
    hint: hint || 'name a button as the page shows it, letter case included.',
  });
  await clickLocator(world.page, target, name, { world, hint });
}

/**
 * Chooses an item of the menu a button opens: presses the button, waits for the menu, presses the item.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} opener - The button that opens the menu.
 * @param {string} item - The menu item, whole.
 * @param {string} what - How the step names the menu, for the message.
 * @param {import('playwright').Locator} [row] - A row to hover first: its buttons show on hover (the page tree).
 */
async function menuChoice(world, opener, item, what, row) {
  if (row) {
    await shown(world, row, { message: `There is no ${what} here.`, found: async () => headings(world) }, 'step');
    await row.filter({ visible: true }).first().hover({ timeout: waitBudget(world, 'lookup') });
  }
  await shown(world, opener, { message: `There is no ${what} here.`, found: async () => headings(world) }, 'step');
  await clickLocator(world.page, opener, what, { world });
  const menu = world.page.getByRole('menu').filter({ visible: true });
  const choice = menu.getByRole('menuitem', { name: item, exact: true });
  await shown(world, choice, {
    message: `The ${what} offers no "${item}".`,
    found: async () => `it offers ${quoted(await visibleTexts(menu.getByRole('menuitem')))}`,
    hint: 'name the item as the menu shows it, letter case included (an account that may not do it sees fewer items).',
  });
  await clickLocator(world.page, choice, item, { world });
}

/**
 * A field of a scope by its label, the way a person reads it: its accessible name (a required field's label carries a
 * star the name leaves out), or its label element.
 *
 * @param {import('playwright').Locator|import('playwright').Page} scope - Where the field is.
 * @param {string} label - Its label.
 */
function field(scope, label) {
  return scope.getByRole('textbox', { name: label, exact: true }).or(scope.getByLabel(label, { exact: true }));
}

/** The dialog open now, by its heading, or any open dialog. */
function dialog(world, name) {
  const all = world.page.getByRole('dialog').filter({ visible: true });
  return name ? all.filter({ has: world.page.getByRole('heading', { name, exact: true }) }) : all;
}

/**
 * Waits for a dialog by its heading.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - Its heading.
 * @returns {Promise<import('playwright').Locator>}
 */
async function openDialog(world, name) {
  const box = dialog(world, name);
  await shown(world, box, {
    message: `No dialog "${name}" opened.`,
    found: async () => `the dialogs ${quoted(await visibleTexts(world.page.getByRole('dialog').getByRole('heading')))}`,
  }, 'step');
  return box.first();
}

/**
 * Presses a button of a dialog and waits for that dialog to close.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The dialog's heading.
 * @param {string} button - The button.
 */
async function confirm(world, name, button) {
  const box = await openDialog(world, name);
  await press(world, box, button);
  await gone(world, dialog(world, name), {
    message: `The dialog "${name}" is still open after "${button}".`,
    found: async () => `it says ${quoted(await visibleTexts(box.locator('p, [role="alert"]')))}`,
  }, 'page');
  await world.smartSettle();
}

/** The notices the page shows now (the app's toast messages). */
async function notices(world) {
  return visibleTexts(world.page.locator(sel(world, 'notice')));
}

/**
 * A read for eventually() that asks the app at most once every few seconds (worldParameters.wiki.pollEvery, 3 s by
 * default) and gives the last answer in between: eventually() reads every 100 ms, which is right for the page and
 * too often for a request to the app (webship/webship-js#802 asks for an interval option).
 *
 * @param {object} world - The cucumber World.
 * @param {function(): Promise<*>} read - The request.
 * @returns {function(): Promise<*>}
 */
function throttled(world, read) {
  const every = (Number(settings(world).pollEvery) || 3) * 1000;
  let last = { at: -Infinity, value: undefined };
  return async () => {
    if (Date.now() - last.at >= every) last = { at: Date.now(), value: await read() };
    return last.value;
  };
}

/** The short id of the page open now, from its address (".../p/<title>-<id>"), or null. */
function pageSlugId(world) {
  return (new URL(world.page.url()).pathname.match(/\/p\/[^/]*?-?([A-Za-z0-9]{10})$/) || [])[1] || null;
}

/**
 * Posts to the app's API with the browser's session and returns its "data".
 *
 * @param {object} world - The cucumber World.
 * @param {string} route - The API route, such as "pages/info".
 * @param {object} body - The body.
 */
async function api(world, route, body) {
  const answer = await sendRequest(world, { method: 'POST', url: appUrl(world, `api/${route}`), data: body, session: true });
  return answer.data && answer.data.data !== undefined ? answer.data.data : answer.data;
}

// ---------------------------------------------------------------------------
// The session
// ---------------------------------------------------------------------------

/** The account menu of the header (it names the workspace and opens the account's items). */
function accountMenu(world) {
  return world.page.locator(sel(world, 'account menu'));
}

/**
 * Who is signed in, from the account menu of the header: the email address its account item shows, or null when the
 * page shows the sign-in form (or no menu), once the page has drawn either. The menu is closed again.
 *
 * @param {object} world - The cucumber World.
 * @returns {Promise<string|null>}
 */
async function signedInAs(world) {
  const menu = accountMenu(world).filter({ visible: true });
  const form = world.page.getByRole('button', { name: 'Sign In', exact: true });
  try {
    await menu.or(form).first().waitFor({ state: 'visible', timeout: waitBudget(world, 'page') });
  } catch (e) {
    if (!isTimeout(e)) throw e;
    return null;
  }
  if (!(await menu.count())) return null;
  await clickLocator(world.page, menu, 'the account menu', { world });
  const items = world.page.getByRole('menu').filter({ visible: true }).getByRole('menuitem');
  const account = items.filter({ hasText: /@/ });
  await shown(world, account, {
    message: 'The account menu names no account.',
    found: async () => `it offers ${quoted(await visibleTexts(items))}`,
  });
  const text = clean(await account.first().innerText());
  await world.page.keyboard.press('Escape');
  await gone(world, world.page.getByRole('menu'), { message: 'The account menu did not close.' }, 'lookup');
  const email = text.match(/\S+@\S+/);
  return email ? email[0] : text;
}

// ---------------------------------------------------------------------------
// Spaces, the page tree and the editor
// ---------------------------------------------------------------------------

/** The sidebar of a space. */
function spaceNav(world) {
  return world.page.getByRole('navigation', { name: 'Space navigation', exact: true });
}

/** The page tree of the space open now. */
function tree(world) {
  return spaceNav(world).getByRole('tree', { name: 'Pages', exact: true });
}

/** A page of the tree by its title. */
function treeItem(world, title) {
  return tree(world).getByRole('treeitem', { name: title, exact: true });
}

/** The titles of the tree, for a message. */
async function treeTitles(world) {
  const names = await tree(world).getByRole('treeitem').evaluateAll((els) => els
    .map((e) => (e.getAttribute('aria-label') || '').trim() || (e.textContent || '').replace(/\s+/g, ' ').trim()));
  return [...new Set(names.filter(Boolean))];
}

/** Waits for the sidebar of a space, or fails saying no space is open. */
async function inSpace(world) {
  await shown(world, spaceNav(world), {
    message: 'No space is open: the page has no space sidebar.',
    found: async () => headings(world),
    hint: 'open one first: When I open the space "Handbook"',
  }, 'page');
}

/**
 * The link of a space in a list of spaces, by its name (the link also reads the space's initials and description).
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} scope - The list.
 * @param {string} name - The space's name.
 */
function spaceLink(world, scope, name) {
  return scope.getByRole('link').filter({ has: world.page.getByText(name, { exact: true }) });
}

/** The names of the spaces of a list, for a message. */
async function spaceNames(scope) {
  return scope.getByRole('link').evaluateAll((els) => els.map((e) => ((e.querySelector('p') || e).textContent || '').trim()).filter(Boolean));
}

/**
 * Opens a space from the list of spaces, by its name.
 *
 * @param {object} world - The cucumber World.
 * @param {string} name - The space's name.
 */
async function openSpace(world, name) {
  await openPage(world, 'spaces');
  const table = world.page.getByRole('main').getByRole('table');
  const link = spaceLink(world, table, name);
  await shown(world, link, {
    message: `The list of spaces has no space "${name}".`,
    found: async () => `the spaces ${quoted(await spaceNames(table))}`,
    hint: `make it first: When I create the space "${name}" with the slug "…"`,
  }, 'page');
  await clickLocator(world.page, link, name, { world });
  await reached(world, /\/s\/[^/]+$/, { message: `The space "${name}" did not open.` });
  await inSpace(world);
}

/**
 * The page's title box, once it can be typed into.
 *
 * @param {object} world - The cucumber World.
 */
function titleBox(world) {
  return world.page.getByRole('textbox', { name: 'Page title', exact: true }).and(world.page.locator('[contenteditable="true"]'));
}

/**
 * The page's content box. With `editable`, only once it can be typed into: the editor shows the page read-only until
 * its live copy is in step with the server, and text typed before that is lost.
 *
 * @param {object} world - The cucumber World.
 * @param {boolean} [editable] - Only the editable box.
 */
function contentBox(world, editable) {
  const box = world.page.getByRole('textbox', { name: 'Page content', exact: true });
  return editable ? box.and(world.page.locator('[contenteditable="true"]')) : box;
}

/** Waits for the editor of the page open now to take typing, or fails saying why. */
async function editorReady(world) {
  await shown(world, contentBox(world, true), {
    message: 'The page content cannot be typed into.',
    found: async () => ((await contentBox(world).count())
      ? 'the content is shown read-only (the page is in the "Viewing" mode, or the account may only read this space)'
      : `no page is open; ${await headings(world)}`),
    hint: 'open a page of a space the account may edit: When I open the page "Getting started"',
  }, 'page');
}

/**
 * Opens a page of the tree of the space open now, by its title. A page under a collapsed page is not in the tree:
 * expand its parent first.
 *
 * @param {object} world - The cucumber World.
 * @param {string} title - The page's title.
 */
async function openTreePage(world, title) {
  await inSpace(world);
  const item = treeItem(world, title);
  await shown(world, item, {
    message: `The page tree has no page "${title}".`,
    found: async () => `the tree shows ${quoted(await treeTitles(world))}`,
    hint: 'a page under another shows once that one is expanded: When I expand the page "…" in the page tree',
  }, 'page');
  await clickLocator(world.page, item.getByText(title, { exact: true }), title, { world });
  await pageOpen(world, title);
}

/**
 * Waits for the page of a title to be the one open: its title box holds the title.
 *
 * @param {object} world - The cucumber World.
 * @param {string} title - The title.
 */
async function pageOpen(world, title) {
  const heading = world.page.getByRole('main').getByRole('heading', { level: 1, name: title, exact: true });
  await shown(world, heading, {
    message: `The page "${title}" did not open.`,
    found: async () => `the page shows ${await headings(world)}`,
  }, 'page');
  await world.smartSettle();
}

/**
 * Gives the page open now a title, typed as a person types, and waits until the page tree shows it (the app saves
 * the title as it is typed).
 *
 * @param {object} world - The cucumber World.
 * @param {string} title - The title.
 */
async function giveTitle(world, title) {
  const box = titleBox(world);
  await shown(world, box, {
    message: 'The page has no title to type into.',
    found: async () => headings(world),
    hint: 'open a page of a space the account may edit first.',
  }, 'page');
  await typeLocator(world.page, box, title, { world, name: 'Page title', leave: null });
  await shown(world, treeItem(world, title), {
    message: `The page tree does not show the new title "${title}".`,
    found: async () => `the tree shows ${quoted(await treeTitles(world))}`,
    hint: 'the app saves the title as it is typed: check the app answers (a lost connection shows a notice).',
  }, 'page');
  await world.smartSettle();
}

/**
 * Types a block at the end of the page content as a person does: a click in the content, the end of the text, a new
 * line when the content has text, then the keys; then waits until the content shows what the check reads.
 *
 * @param {object} world - The cucumber World.
 * @param {string[]} lines - The lines to type; each after the first goes on a new line (Enter).
 * @param {import('playwright').Locator} expect - What the content must show afterwards.
 * @param {string} what - How the step names it, for the message.
 * @param {number} [closing] - How many Enter presses end the block (a list ends with an empty item).
 */
async function typeAtEnd(world, lines, expect, what, closing = 0) {
  await editorReady(world);
  const box = contentBox(world, true).first();
  const page = world.page;
  try {
    await box.click({ timeout: waitBudget(world, 'lookup') });
    await box.press('ControlOrMeta+End', { timeout: waitBudget(world, 'lookup') });
    if (clean(await box.innerText())) await box.press('Enter');
    for (let i = 0; i < lines.length; i += 1) {
      if (i) await box.press('Enter');
      await box.pressSequentially(lines[i], { timeout: waitBudget(world, 'step') });
    }
    for (let i = 0; i < closing; i += 1) await box.press('Enter');
  } catch (e) {
    throw failure(page, `Could not type ${what} into the page content.`, { found: excerpt(e.message, 160), hint: 'wait for the page to open first.' });
  }
  await shown(world, expect, {
    message: `The page content does not show ${what} after typing it.`,
    found: async () => `it shows "${excerpt(clean(await contentBox(world).first().innerText()), 160)}"`,
    hint: 'the text went elsewhere: check no dialog or menu took the focus.',
  }, 'step');
}

// ---------------------------------------------------------------------------
// Tables of the settings pages and the trash
// ---------------------------------------------------------------------------

/** The rows of the table of the main part of the page (or of a scope), but the header. */
function rows(scope) {
  return scope.getByRole('row').filter({ hasNot: scope.getByRole('columnheader') });
}

/** A row by a text one of its parts shows whole (a name, an email address, a role). */
function rowOf(scope, text) {
  const page = typeof scope.page === 'function' ? scope.page() : scope;
  return rows(scope).filter({ has: page.getByText(text, { exact: true }) });
}

/** The first texts of the rows, for a message. */
async function rowNames(scope) {
  return (await visibleTexts(rows(scope))).map((t) => excerpt(t, 50));
}

/**
 * Waits for the table of the page to be drawn (a row, or its empty row) and lets it settle.
 *
 * @param {object} world - The cucumber World.
 * @param {import('playwright').Locator} scope - Where the table is.
 */
async function tableDrawn(world, scope) {
  // A table with rows, or the empty state the page shows instead ("No pages in trash", "No results found...").
  await shown(world, rows(scope).or(scope.getByText(/^No .*(found|trash|yet)/i)), {
    message: 'The page shows no table and no empty list.',
    found: async () => headings(world),
  }, 'page');
  await world.smartSettle();
}

module.exports = {
  // webship-js
  waitBudget, eventually, clickLocator, fillLocator, typeLocator, chooseOption, oneVisible, failure, isTimeout,
  excerpt, gotoUrl, resolveUrl, ifShown, resolveUser, setChecked, sendRequest, withinTimeLimit, OWN_LENGTH,
  // this pack
  PRESET, mergeSelectorPreset, sel, field, throttled, pageSlugId, api, spaceLink, spaceNames, settings, escape, clean, quoted, visibleTexts, headings, appUrl, openPage, shown,
  gone, presence, reached, press, menuChoice, dialog, openDialog, confirm, notices, accountMenu, signedInAs, spaceNav,
  tree, treeItem, treeTitles, inSpace, openSpace, titleBox, contentBox, editorReady, openTreePage, pageOpen, giveTitle,
  typeAtEnd, rows, rowOf, rowNames, tableDrawn, DEFAULT_HINT,
};
