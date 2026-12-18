import test from 'node:test';
import assert from 'node:assert/strict';
import { getRecipeIndex, getRecipe } from '../js/recipe-data.js';

test('getRecipeIndex returns the parsed index on a successful fetch', async () => {
  const index = [{ id: 'a', title: 'A' }];
  const result = await getRecipeIndex(async () => ({ ok: true, json: async () => index }));
  assert.deepEqual(result, index);
});

test('getRecipeIndex throws on a non-ok response', async () => {
  await assert.rejects(() => getRecipeIndex(async () => ({ ok: false, status: 500 })));
});

test('getRecipe fetches the recipe by id and returns the parsed JSON', async () => {
  const recipe = { id: 'chicken-piccata', title: 'Chicken Piccata' };
  let requestedUrl;
  const result = await getRecipe(async (url) => {
    requestedUrl = url;
    return { ok: true, json: async () => recipe };
  }, 'chicken-piccata');
  assert.equal(requestedUrl, 'recipes/chicken-piccata.json');
  assert.deepEqual(result, recipe);
});

test('getRecipe throws on a non-ok response', async () => {
  await assert.rejects(() => getRecipe(async () => ({ ok: false, status: 404 }), 'missing'));
});
