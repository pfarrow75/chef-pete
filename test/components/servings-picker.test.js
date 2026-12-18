import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderServingsPicker } from '../../js/components/servings-picker.js';

function makeDoc() {
  return new JSDOM('<div id="root"></div>').window.document;
}

test('renderServingsPicker marks exactly the current preset as pressed and calls onPick on click', () => {
  const doc = makeDoc();
  let picked;
  const picker = renderServingsPicker(doc, [2, 4, 6], 4, (n) => {
    picked = n;
  });
  doc.getElementById('root').appendChild(picker);

  const buttons = [...picker.querySelectorAll('button')];
  assert.deepEqual(
    buttons.map((b) => b.getAttribute('aria-pressed')),
    ['false', 'true', 'false']
  );

  buttons[2].click();
  assert.equal(picked, 6);
});
