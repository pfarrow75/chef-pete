import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { validateRecipe } from '../js/schema.js';

const files = readdirSync('recipes').filter((f) => f !== 'index.json' && f.endsWith('.json'));

test('recipes/ has 14 ported recipe files', () => {
  assert.equal(files.length, 14);
});

for (const file of files) {
  test(`recipes/${file} validates against the schema`, () => {
    const recipe = JSON.parse(readFileSync(`recipes/${file}`, 'utf8'));
    const { valid, errors } = validateRecipe(recipe);
    assert.deepEqual(errors, []);
    assert.equal(valid, true);
  });
}

test('recipes/index.json lists exactly the 14 ported recipes, matching their ids/titles', () => {
  const index = JSON.parse(readFileSync('recipes/index.json', 'utf8'));
  assert.equal(index.length, 14);
  for (const entry of index) {
    const recipe = JSON.parse(readFileSync(`recipes/${entry.id}.json`, 'utf8'));
    assert.equal(entry.title, recipe.title);
    assert.equal(entry.heroColor, recipe.heroColor);
    assert.equal(entry.baseServings, recipe.baseServings);
  }
});
