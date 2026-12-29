import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderTagFilter } from '../../js/components/tag-filter.js';

function makeDoc() {
  return new JSDOM('<div id="root"></div>').window.document;
}

test('renderTagFilter lists "All categories" plus each tag, with the active one selected', () => {
  const doc = makeDoc();
  const el = renderTagFilter(doc, ['beef', 'chicken'], 'chicken', () => {});
  const select = el.querySelector('select');
  assert.deepEqual([...select.options].map((o) => o.textContent), ['All categories', 'beef', 'chicken']);
  assert.equal(select.value, 'chicken');
});

test('renderTagFilter defaults to "All categories" selected when there is no active tag', () => {
  const doc = makeDoc();
  const el = renderTagFilter(doc, ['beef', 'chicken'], null, () => {});
  assert.equal(el.querySelector('select').value, '');
});

test('renderTagFilter calls onPick with the selected tag, or null for "All categories"', () => {
  const doc = makeDoc();
  let picked = 'unset';
  const el = renderTagFilter(doc, ['beef', 'chicken'], null, (tag) => {
    picked = tag;
  });
  const select = el.querySelector('select');

  select.value = 'beef';
  select.dispatchEvent(new doc.defaultView.Event('change'));
  assert.equal(picked, 'beef');

  select.value = '';
  select.dispatchEvent(new doc.defaultView.Event('change'));
  assert.equal(picked, null);
});
