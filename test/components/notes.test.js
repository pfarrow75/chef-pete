import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { renderNoteList, renderNoteForm } from '../../js/components/notes.js';

function makeDoc() {
  return new JSDOM('<div id="root"></div>').window.document;
}

test('renderNoteList renders one <li> per note, in the given order', () => {
  const doc = makeDoc();
  const list = renderNoteList(doc, [{ text: 'second' }, { text: 'first' }]);
  const items = [...list.querySelectorAll('li')];
  assert.deepEqual(items.map((li) => li.textContent), ['second', 'first']);
});

test('renderNoteList renders an empty list for no notes', () => {
  const doc = makeDoc();
  const list = renderNoteList(doc, []);
  assert.equal(list.children.length, 0);
});

test('renderNoteForm carries the styling hooks base.css targets (review finding I5 — Task 7 orphaned #note-form/#note-input)', () => {
  const doc = makeDoc();
  const form = renderNoteForm(doc, () => {});
  assert.ok(form.classList.contains('note-form'));
  assert.ok(form.querySelector('input').classList.contains('note-input'));
});

test('renderNoteForm calls onSubmit with the trimmed text and clears the input', () => {
  const doc = makeDoc();
  let submitted;
  const form = renderNoteForm(doc, (text) => {
    submitted = text;
  });
  doc.getElementById('root').appendChild(form);

  const input = form.querySelector('input');
  input.value = '  a note  ';
  form.dispatchEvent(new doc.defaultView.Event('submit', { cancelable: true }));

  assert.equal(submitted, 'a note');
  assert.equal(input.value, '');
});

test('renderNoteForm does not call onSubmit for empty/whitespace-only input', () => {
  const doc = makeDoc();
  let called = false;
  const form = renderNoteForm(doc, () => {
    called = true;
  });
  doc.getElementById('root').appendChild(form);

  form.querySelector('input').value = '   ';
  form.dispatchEvent(new doc.defaultView.Event('submit', { cancelable: true }));

  assert.equal(called, false);
});
