import test from 'node:test';
import assert from 'node:assert/strict';
import { scaleAmount, formatAmount } from '../js/scale.js';

function installLocalStoragePolyfill() {
  const data = new Map();
  globalThis.localStorage = {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

installLocalStoragePolyfill();
const { groupBySection, flattenCombined, renderSteps } = await import('../js/recipe-view.js');
const { setChecked } = await import('../js/store.js');

function fixtureRecipe() {
  return {
    id: 'fixture',
    baseServings: 4,
    sections: [
      {
        name: 'Marinade',
        ingredients: [
          { amount: 2, unit: 'clove', name: 'garlic', roundingRule: 'whole', section: 'Marinade', shoppingKey: 'garlic' },
          { amount: 0, unit: 'To taste', name: 'salt', roundingRule: 'fixed', section: 'Marinade', shoppingKey: null },
        ],
      },
      {
        name: 'Rice',
        ingredients: [
          { amount: 1, unit: 'clove', name: 'garlic, minced', roundingRule: 'whole', section: 'Rice', shoppingKey: 'garlic' },
          { amount: 0, unit: 'To taste', name: 'salt', roundingRule: 'fixed', section: 'Rice', shoppingKey: null },
        ],
      },
    ],
    steps: [
      'Add <span data-s="2|tbsp|frac"></span> of oil.',
      'Cool, then split into <span data-n></span> containers.',
    ],
  };
}

test('groupBySection groups and scales rows correctly for a non-base serving count', () => {
  const groups = groupBySection(fixtureRecipe(), 8);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].name, 'Marinade');
  assert.equal(groups[0].rows[0].displayAmount, '4 cloves'); // 2 cloves * 8/4
});

test('flattenCombined sums rows sharing a shoppingKey (same unit/roundingRule)', () => {
  const rows = flattenCombined(fixtureRecipe(), 4);
  const garlicRows = rows.filter((r) => r.shoppingKey === 'garlic');
  assert.equal(garlicRows.length, 1);
  assert.equal(garlicRows[0].displayAmount, '3 cloves'); // 2 + 1 cloves at base servings
});

test('flattenCombined keeps shoppingKey:null rows separate even with identical names', () => {
  const rows = flattenCombined(fixtureRecipe(), 4);
  const saltRows = rows.filter((r) => r.name === 'salt');
  assert.equal(saltRows.length, 2);
});

test('renderSteps resolves a data-s placeholder to the same scaled/formatted string', () => {
  const [step] = renderSteps(fixtureRecipe(), 8);
  const expected = formatAmount(scaleAmount(2, 4, 8, 'frac'), 'tbsp');
  assert.equal(step, `Add ${expected} of oil.`);
});

test('renderSteps drops a step built around a data-n placeholder', () => {
  const steps = renderSteps(fixtureRecipe(), 4);
  assert.equal(steps.length, 1);
});

test('"fixed"/"ref" label-style rows (unit holds the whole display text) show the unit alone', () => {
  const recipe = fixtureRecipe();
  recipe.sections[0].ingredients.push(
    { amount: 0, unit: 'Pinch', name: 'of nutmeg', roundingRule: 'fixed', section: 'Marinade', shoppingKey: null },
    { amount: 1, unit: '1', name: 'bay leaf', roundingRule: 'fixed', section: 'Marinade', shoppingKey: null },
    { amount: 1, unit: '1 piece', name: 'kombu, about 4 inches', roundingRule: 'fixed', section: 'Marinade', shoppingKey: null },
  );
  const groups = groupBySection(recipe, 8); // non-base servings — must not scale these at all
  const [, salt, nutmeg, bayLeaf, kombu] = groups[0].rows;
  assert.equal(salt.displayAmount, 'To taste');
  assert.equal(nutmeg.displayAmount, 'Pinch');
  assert.equal(bayLeaf.displayAmount, '1');
  assert.equal(kombu.displayAmount, '1 piece');
});

test('"fixed"/"ref" rows with a real measurement unit show amount+unit literally, unscaled', () => {
  const recipe = fixtureRecipe();
  recipe.sections[0].ingredients.push(
    { amount: 1, unit: 'cup', name: 'braising liquid, strained (from above)', roundingRule: 'ref', section: 'Marinade', shoppingKey: null },
    { amount: 0.25, unit: 'cup', name: 'braising liquid (from above)', roundingRule: 'ref', section: 'Marinade', shoppingKey: null },
  );
  const groups = groupBySection(recipe, 8); // non-base servings — must not scale these at all
  const [, , liquidWhole, liquidQuarter] = groups[0].rows;
  assert.equal(liquidWhole.displayAmount, '1 cup');
  assert.equal(liquidQuarter.displayAmount, '¼ cup');
});

test('checked state survives across groupBySection and flattenCombined at different servings', () => {
  const recipe = fixtureRecipe();
  setChecked(recipe.id, '0:1', true); // Marinade's "salt" row (unmerged — shoppingKey: null)
  const grouped = groupBySection(recipe, 6);
  const flattened = flattenCombined(recipe, 8);
  assert.equal(grouped[0].rows[1].checked, true);
  const marinadeSalt = flattened.find((r) => r.name === 'salt' && r.rowIds.includes('0:1'));
  const riceSalt = flattened.find((r) => r.name === 'salt' && r.rowIds.includes('1:1'));
  assert.equal(marinadeSalt.checked, true);
  assert.equal(riceSalt.checked, false);
});
