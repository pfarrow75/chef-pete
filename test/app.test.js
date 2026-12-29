import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

globalThis.__CHEFPETE_TEST__ = true;
const { initApp } = await import('../js/app.js');

function makeDom() {
  return new JSDOM(
    '<a id="account-icon"></a><div id="list"></div><input id="search"><div id="tags"></div>'
  ).window.document;
}

test('renders an explicit message when the recipes fetch fails (review finding C2 / Review Focus #4)', async () => {
  const doc = makeDom();
  await initApp(doc, async () => ({ ok: false, status: 500 }));
  assert.match(doc.getElementById('list').textContent, /connect once to finish installing/);
});

test('renders an explicit message when fetch itself rejects (offline, no service worker yet)', async () => {
  const doc = makeDom();
  await initApp(doc, async () => {
    throw new Error('network error');
  });
  assert.match(doc.getElementById('list').textContent, /connect once to finish installing/);
});

test('renders a card per recipe on success, and an empty-state message for a query matching nothing', async () => {
  const doc = makeDom();
  const recipes = [
    { id: 'a', title: 'Chicken Piccata', tags: ['chicken'], heroColor: '#111' },
    { id: 'b', title: 'Parmesan Risotto', tags: ['vegetarian'], heroColor: '#222' },
  ];
  await initApp(doc, async () => ({ ok: true, json: async () => recipes }));
  assert.equal(doc.querySelectorAll('.card').length, 2);

  doc.getElementById('search').value = 'nonexistent-dish';
  doc.getElementById('search').dispatchEvent(new doc.defaultView.Event('input'));
  assert.equal(doc.querySelectorAll('.card').length, 0);
  assert.match(doc.getElementById('list').textContent, /No recipes match/);
});

test('selecting a tag in the category dropdown filters the list, and selecting "All categories" clears it', async () => {
  const doc = makeDom();
  const recipes = [
    { id: 'a', title: 'Chicken Piccata', tags: ['chicken'], heroColor: '#111' },
    { id: 'b', title: 'Parmesan Risotto', tags: ['vegetarian'], heroColor: '#222' },
  ];
  await initApp(doc, async () => ({ ok: true, json: async () => recipes }));
  const select = doc.querySelector('#tags select');

  select.value = 'chicken';
  select.dispatchEvent(new doc.defaultView.Event('change'));
  assert.equal(doc.querySelectorAll('.card').length, 1);

  select.value = '';
  select.dispatchEvent(new doc.defaultView.Event('change'));
  assert.equal(doc.querySelectorAll('.card').length, 2);
});
