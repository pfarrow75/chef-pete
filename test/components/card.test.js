import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderRecipeCard } from '../../js/components/card.js';

function makeDoc() {
  return new JSDOM('<div id="root"></div>').window.document;
}

test('renderRecipeCard produces an <a class="card"> with the right href, title, and tags', () => {
  const doc = makeDoc();
  const recipe = { id: 'chicken-piccata', title: 'Chicken Piccata', tags: ['chicken', 'weeknight'], heroColor: '#112233' };

  const card = renderRecipeCard(doc, recipe);

  assert.equal(card.tagName, 'A');
  assert.ok(card.classList.contains('card'));
  assert.equal(card.getAttribute('href'), 'recipe.html?id=chicken-piccata');
  assert.match(card.textContent, /Chicken Piccata/);
  assert.match(card.textContent, /chicken, weeknight/);
});
