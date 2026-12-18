import test from 'node:test';
import assert from 'node:assert/strict';
import { validateRecipe } from '../js/schema.js';

function validRecipe() {
  return {
    id: 'test-recipe',
    title: 'Test Recipe',
    lede: 'A short description of the dish.',
    meta: ['About 40 minutes', 'One pan'],
    heroColor: '#112233',
    accentColor: '#ffffff',
    tags: ['test'],
    baseServings: 4,
    startServings: 4,
    presets: [2, 3, 4, 6],
    optionalSections: [],
    buyingHints: {},
    warnings: [],
    sections: [
      { name: 'Main', ingredients: [
        { amount: 1, unit: 'cup', name: 'rice', roundingRule: 'frac', section: 'Main', shoppingKey: 'rice' },
      ] },
    ],
    steps: ['Cook the rice.'],
  };
}

test('a valid fixture recipe passes', () => {
  const result = validateRecipe(validRecipe());
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, []);
});

test('missing title fails with an error mentioning title', () => {
  const recipe = validRecipe();
  delete recipe.title;
  const result = validateRecipe(recipe);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('title')));
});

test('a roundingRule outside the 7 allowed values fails', () => {
  const recipe = validRecipe();
  recipe.sections[0].ingredients[0].roundingRule = 'exact';
  const result = validateRecipe(recipe);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('roundingRule')));
});

test('an ingredient section with no matching sections[].name fails', () => {
  const recipe = validRecipe();
  recipe.sections[0].ingredients[0].section = 'Nonexistent';
  const result = validateRecipe(recipe);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('section')));
});

test('missing lede fails with an error mentioning lede', () => {
  const recipe = validRecipe();
  delete recipe.lede;
  const result = validateRecipe(recipe);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('lede')));
});

test('meta must be an array of strings', () => {
  const recipe = validRecipe();
  recipe.meta = 'not an array';
  const result = validateRecipe(recipe);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('meta')));
});

test('a warnings entry with maxServings less than minServings fails', () => {
  const recipe = validRecipe();
  recipe.warnings = [{ minServings: 6, maxServings: 2, message: 'bad range' }];
  const result = validateRecipe(recipe);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((e) => e.includes('warnings')));
});
