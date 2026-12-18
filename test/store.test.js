import test from 'node:test';
import assert from 'node:assert/strict';

function installLocalStoragePolyfill() {
  const data = new Map();
  globalThis.localStorage = {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

installLocalStoragePolyfill();
const { getChecked, setChecked } = await import('../js/store.js');

test('setting a row checked makes it appear in getChecked for that recipe', () => {
  setChecked('recipe-a', '0:0', true);
  assert.ok(getChecked('recipe-a').has('0:0'));
});

test('checking a row in one recipe does not appear in another recipe', () => {
  setChecked('recipe-a', '0:1', true);
  setChecked('recipe-b', '0:1', true);
  // clear recipe-b's row and confirm recipe-a's is untouched
  setChecked('recipe-b', '0:1', false);
  assert.ok(getChecked('recipe-a').has('0:1'));
  assert.ok(!getChecked('recipe-b').has('0:1'));
});

test('un-checking a row removes it', () => {
  setChecked('recipe-c', '1:0', true);
  assert.ok(getChecked('recipe-c').has('1:0'));
  setChecked('recipe-c', '1:0', false);
  assert.ok(!getChecked('recipe-c').has('1:0'));
});
