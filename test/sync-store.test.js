import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import fs from 'node:fs';
import {
  getChecked,
  setChecked,
  getNotes,
  addNote,
  getCookLog,
  logCookedToday,
} from '../js/sync-store.js';

const TEST_UID = 'test-uid';

let testEnv;
let db;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'chef-pete',
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules: fs.readFileSync('firestore.rules', 'utf8'),
    },
  });
});

after(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  db = testEnv.authenticatedContext(TEST_UID).firestore();
});

test('setChecked then getChecked round-trips for one recipe', async () => {
  await setChecked(db, TEST_UID, 'soup', 'row-1', true);
  const checked = await getChecked(db, TEST_UID, 'soup');
  assert.deepEqual([...checked], ['row-1']);
});

test('two different recipe IDs do not leak into each other', async () => {
  await setChecked(db, TEST_UID, 'soup', 'row-1', true);
  await setChecked(db, TEST_UID, 'stew', 'row-9', true);

  const soupChecked = await getChecked(db, TEST_UID, 'soup');
  const stewChecked = await getChecked(db, TEST_UID, 'stew');

  assert.deepEqual([...soupChecked], ['row-1']);
  assert.deepEqual([...stewChecked], ['row-9']);
});

test('un-checking a row removes it', async () => {
  await setChecked(db, TEST_UID, 'soup', 'row-1', true);
  await setChecked(db, TEST_UID, 'soup', 'row-1', false);
  const checked = await getChecked(db, TEST_UID, 'soup');
  assert.deepEqual([...checked], []);
});

test('addNote then getNotes returns newest-first', async () => {
  await addNote(db, TEST_UID, 'soup', 'first note');
  await addNote(db, TEST_UID, 'soup', 'second note');

  const notes = await getNotes(db, TEST_UID, 'soup');

  assert.equal(notes.length, 2);
  assert.equal(notes[0].text, 'second note');
  assert.equal(notes[1].text, 'first note');
});

test('logCookedToday appends rather than overwrites', async () => {
  await logCookedToday(db, TEST_UID, 'soup', 2);
  await logCookedToday(db, TEST_UID, 'soup', 4);

  const log = await getCookLog(db, TEST_UID, 'soup');

  assert.equal(log.length, 2);
});
