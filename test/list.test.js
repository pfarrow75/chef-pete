import test from 'node:test';
import assert from 'node:assert/strict';
import { filterRecipes, uniqueTags } from '../js/list.js';

function recipes() {
  return [
    { id: 'a', title: 'Chicken Piccata', tags: ['chicken', 'italian'] },
    { id: 'b', title: 'Garlic Butter Steak', tags: ['beef'] },
    { id: 'c', title: 'Parmesan Risotto', tags: ['italian', 'vegetarian'] },
  ];
}

test('empty query and no tag returns every recipe unchanged', () => {
  const result = filterRecipes(recipes(), {});
  assert.equal(result.length, 3);
});

test('a query matching a title substring returns only that recipe', () => {
  const result = filterRecipes(recipes(), { query: 'piccata' });
  assert.deepEqual(result.map((r) => r.id), ['a']);
});

test('a query matching nothing returns an empty array', () => {
  const result = filterRecipes(recipes(), { query: 'xyz-not-a-recipe' });
  assert.deepEqual(result, []);
});

test('a tag filter narrows to recipes containing that tag', () => {
  const result = filterRecipes(recipes(), { tag: 'italian' });
  assert.deepEqual(result.map((r) => r.id).sort(), ['a', 'c']);
});

test('uniqueTags returns a deduplicated, sorted list', () => {
  assert.deepEqual(uniqueTags(recipes()), ['beef', 'chicken', 'italian', 'vegetarian']);
});
