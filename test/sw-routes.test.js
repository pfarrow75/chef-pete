import test from 'node:test';
import assert from 'node:assert/strict';
import { isRecipeRequest, shellMatchOptions } from '../js/sw-routes.js';

test('isRecipeRequest identifies /recipes/ paths', () => {
  assert.equal(isRecipeRequest('https://pfarrow75.github.io/chef-pete/recipes/hibachi.json'), true);
  assert.equal(isRecipeRequest('https://pfarrow75.github.io/chef-pete/recipes/index.json'), true);
  assert.equal(isRecipeRequest('https://pfarrow75.github.io/chef-pete/index.html'), false);
  assert.equal(isRecipeRequest('https://pfarrow75.github.io/chef-pete/recipe.html?id=hibachi'), false);
});

test('shellMatchOptions ignores the query string for shell navigations (review finding C1)', () => {
  // recipe.html?id=X must still hit the precached "recipe.html" cache entry —
  // Cache.match defaults to exact-match-including-query, which this app's
  // links never satisfy, so every recipe page previously failed offline.
  assert.deepEqual(shellMatchOptions('https://pfarrow75.github.io/chef-pete/recipe.html?id=hibachi'), {
    ignoreSearch: true,
  });
  assert.deepEqual(shellMatchOptions('https://pfarrow75.github.io/chef-pete/index.html'), { ignoreSearch: true });
});
