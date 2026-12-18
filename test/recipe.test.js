import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

globalThis.__CHEFPETE_TEST__ = true;
const { initRecipePage } = await import('../js/recipe.js');

function fakeChecklistStore() {
  const checked = new Set();
  return {
    getChecked: async () => new Set(checked),
    setChecked: async (_recipeId, rowId, isChecked) => {
      if (isChecked) checked.add(rowId);
      else checked.delete(rowId);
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
  await initRecipePage(doc, async () => ({ ok: false, status: 404 }), '?id=fixture', fakeChecklistStore());
  assert.match(doc.getElementById('ingredients').textContent, /connect once to finish installing/);
});

test('renders the recipe title, ingredients, and an optional-section label', async () => {
  const doc = makeDom();
  const recipe = fixtureRecipe();
  await initRecipePage(doc, async () => ({ ok: true, json: async () => recipe }), '?id=fixture', fakeChecklistStore());
  assert.equal(doc.getElementById('title').textContent, 'Fixture Recipe');
  assert.match(doc.getElementById('ingredients').textContent, /Optional heat \(optional\)/);
});

test('renders the lede and meta facts (review finding I1 — these were dropped from the port entirely)', async () => {
  const doc = makeDom();
  const recipe = fixtureRecipe();
  await initRecipePage(doc, async () => ({ ok: true, json: async () => recipe }), '?id=fixture', fakeChecklistStore());
  assert.equal(doc.getElementById('lede').textContent, 'A short, appetizing description of the dish.');
  assert.deepEqual(
    [...doc.querySelectorAll('#meta li')].map((li) => li.textContent),
    ['About 40 minutes', 'One pan']
  );
});

test('clicking a servings preset rescales the visible ingredient amounts', async () => {
  const doc = makeDom();
  const recipe = fixtureRecipe();
  await initRecipePage(doc, async () => ({ ok: true, json: async () => recipe }), '?id=fixture', fakeChecklistStore());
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
  await initRecipePage(doc, async () => ({ ok: true, json: async () => recipe }), '?id=fixture', fakeChecklistStore());
  const checkbox = doc.querySelector('#ingredients input[type=checkbox]');
  const li = checkbox.closest('li');
  checkbox.checked = true;
  checkbox.dispatchEvent(new doc.defaultView.Event('change'));
  assert.equal(li.className, 'done');
  // the same node is still attached — a full re-render would have replaced it
  assert.ok(doc.getElementById('ingredients').contains(checkbox));
});
