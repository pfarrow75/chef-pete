import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderIngredientRow } from '../../js/components/ingredient-row.js';

function makeDoc() {
  return new JSDOM('<div id="root"></div>').window.document;
}

test('renderIngredientRow produces a checkbox whose change event calls onToggle with the new checked state', () => {
  const doc = makeDoc();
  const row = { displayAmount: '2 cloves', name: 'garlic', checked: false, rowIds: ['0:0'] };
  let received;
  const li = renderIngredientRow(doc, row, (checked) => {
    received = checked;
  });

  doc.getElementById('root').appendChild(li);
  const checkbox = li.querySelector('input[type=checkbox]');
  assert.equal(checkbox.checked, false);
  assert.match(li.textContent, /2 cloves garlic/);

  checkbox.checked = true;
  checkbox.dispatchEvent(new doc.defaultView.Event('change'));
  assert.equal(received, true);
  assert.equal(li.className, 'done');
});

test('renderIngredientRow starts in the "done" state when row.checked is true', () => {
  const doc = makeDoc();
  const row = { displayAmount: '1 cup', name: 'stock', checked: true, rowIds: ['1:0'] };
  const li = renderIngredientRow(doc, row, () => {});
  assert.equal(li.className, 'done');
  assert.equal(li.querySelector('input[type=checkbox]').checked, true);
});
