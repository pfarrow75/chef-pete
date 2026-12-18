import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

globalThis.__CHEFPETE_TEST__ = true;
const { initRecipePage } = await import('../js/recipe.js');

function fakeSyncStore() {
  const checked = new Set();
  const notes = [];
  const cookLog = [];
  return {
    getChecked: async () => new Set(checked),
    setChecked: async (_recipeId, rowId, isChecked) => {
      if (isChecked) checked.add(rowId);
      else checked.delete(rowId);
    },
    getNotes: async () => [...notes],
    addNote: async (_recipeId, text) => {
      notes.unshift({ text, date: new Date().toISOString() });
    },
    getCookLog: async () => [...cookLog],
    logCookedToday: async (_recipeId, people) => {
      cookLog.unshift({ date: new Date().toISOString(), people });
    },
  };
}

const SHELL_HTML = `
  <h1 id="title"></h1>
  <p id="lede"></p>
  <ul id="meta"></ul>
  <div id="presets"></div>
  <p id="warnings" hidden></p>
  <button id="view-section" aria-pressed="true">By section</button>
  <button id="view-shopping" aria-pressed="false">Shopping list</button>
  <div id="ingredients"></div>
  <div id="method"></div>
  <ul id="notes"></ul>
  <form id="note-form">
    <input id="note-input" type="text">
    <button type="submit">Add note</button>
  </form>
  <button id="made-it-btn" type="button">I made this</button>
  <span id="made-it-status"></span>
  <ul id="cook-log"></ul>
`;

function makeDom() {
  return new JSDOM(SHELL_HTML, { url: 'https://pfarrow75.github.io/chef-pete/recipe.html?id=fixture' }).window
    .document;
}

function fixtureRecipe() {
  return {
    id: 'fixture',
    title: 'Fixture Recipe',
    lede: 'A short, appetizing description of the dish.',
    meta: ['About 40 minutes', 'One pan'],
    heroColor: '#112233',
    accentColor: '#ffffff',
    baseServings: 4,
    startServings: 4,
    presets: [2, 4, 6],
    optionalSections: ['Optional heat'],
    warnings: [{ minServings: 6, maxServings: null, message: 'Use a bigger pot.' }],
    sections: [
      {
        name: 'Main',
        ingredients: [{ amount: 2, unit: 'clove', name: 'garlic', roundingRule: 'whole', section: 'Main', shoppingKey: 'garlic' }],
      },
      {
        name: 'Optional heat',
        ingredients: [{ amount: 1, unit: 'tsp', name: 'cayenne', roundingRule: 'frac', section: 'Optional heat', shoppingKey: 'cayenne' }],
      },
    ],
    steps: ['Cook it.'],
  };
}

test('renders an explicit message when the recipe fetch fails (review finding C2 / Review Focus #4)', async () => {
  const doc = makeDom();
  await initRecipePage(doc, async () => ({ ok: false, status: 404 }), '?id=fixture', fakeSyncStore());
  assert.match(doc.getElementById('ingredients').textContent, /connect once to finish installing/);
});

test('renders the recipe title, ingredients, and an optional-section label', async () => {
  const doc = makeDom();
  const recipe = fixtureRecipe();
  await initRecipePage(doc, async () => ({ ok: true, json: async () => recipe }), '?id=fixture', fakeSyncStore());
  assert.equal(doc.getElementById('title').textContent, 'Fixture Recipe');
  assert.match(doc.getElementById('ingredients').textContent, /Optional heat \(optional\)/);
});

test('renders the lede and meta facts (review finding I1 — these were dropped from the port entirely)', async () => {
  const doc = makeDom();
  const recipe = fixtureRecipe();
  await initRecipePage(doc, async () => ({ ok: true, json: async () => recipe }), '?id=fixture', fakeSyncStore());
  assert.equal(doc.getElementById('lede').textContent, 'A short, appetizing description of the dish.');
  assert.deepEqual(
    [...doc.querySelectorAll('#meta li')].map((li) => li.textContent),
    ['About 40 minutes', 'One pan']
  );
});

test('clicking a servings preset rescales the visible ingredient amounts', async () => {
  const doc = makeDom();
  const recipe = fixtureRecipe();
  await initRecipePage(doc, async () => ({ ok: true, json: async () => recipe }), '?id=fixture', fakeSyncStore());
  const sixBtn = [...doc.querySelectorAll('#presets button')].find((b) => b.textContent === '6');
  sixBtn.click();
  // the click handler's refresh() is async (it awaits checklistStore.getChecked
  // first) but the handler itself fires-and-forgets it, so give pending
  // microtasks a turn before asserting on the re-rendered DOM.
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.match(doc.getElementById('ingredients').textContent, /3 cloves garlic/); // 2 * 6/4
  assert.match(doc.getElementById('warnings').textContent, /Use a bigger pot/);
});

test('checking an ingredient toggles it in place without destroying the checkbox node (review finding I9)', async () => {
  const doc = makeDom();
  const recipe = fixtureRecipe();
  await initRecipePage(doc, async () => ({ ok: true, json: async () => recipe }), '?id=fixture', fakeSyncStore());
  const checkbox = doc.querySelector('#ingredients input[type=checkbox]');
  const li = checkbox.closest('li');
  checkbox.checked = true;
  checkbox.dispatchEvent(new doc.defaultView.Event('change'));
  assert.equal(li.className, 'done');
  // the same node is still attached — a full re-render would have replaced it
  assert.ok(doc.getElementById('ingredients').contains(checkbox));
});

test('notes and cook log render nothing (not an error) when their fetch is empty', async () => {
  const doc = makeDom();
  const recipe = fixtureRecipe();
  await initRecipePage(doc, async () => ({ ok: true, json: async () => recipe }), '?id=fixture', fakeSyncStore());
  assert.equal(doc.getElementById('notes').children.length, 0);
  assert.equal(doc.getElementById('cook-log').children.length, 0);
});

test('adding a note appends it to the rendered list, newest first', async () => {
  const doc = makeDom();
  const recipe = fixtureRecipe();
  await initRecipePage(doc, async () => ({ ok: true, json: async () => recipe }), '?id=fixture', fakeSyncStore());

  const input = doc.getElementById('note-input');
  input.value = 'first note';
  doc.getElementById('note-form').dispatchEvent(new doc.defaultView.Event('submit', { cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 0));

  input.value = 'second note';
  doc.getElementById('note-form').dispatchEvent(new doc.defaultView.Event('submit', { cancelable: true }));
  await new Promise((resolve) => setTimeout(resolve, 0));

  const notes = [...doc.querySelectorAll('#notes li')].map((li) => li.textContent);
  assert.deepEqual(notes, ['second note', 'first note']);
  assert.equal(input.value, '');
});

test('clicking "I made this" adds a cook-log entry and shows a brief confirmation', async () => {
  const doc = makeDom();
  const recipe = fixtureRecipe();
  await initRecipePage(doc, async () => ({ ok: true, json: async () => recipe }), '?id=fixture', fakeSyncStore());

  doc.getElementById('made-it-btn').click();
  await new Promise((resolve) => setTimeout(resolve, 0));

  assert.equal(doc.querySelectorAll('#cook-log li').length, 1);
  assert.match(doc.getElementById('made-it-status').textContent, /Logged/);
});
