import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from '@firebase/firestore';

let testEnv;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'chef-pete-test',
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
});

test('an authenticated user can read and write their own recipe doc', async () => {
  const db = testEnv.authenticatedContext('alice').firestore();
  await assertSucceeds(setDoc(doc(db, 'users/alice/recipes/r1'), { checked: ['row-1'] }));
  const snap = await assertSucceeds(getDoc(doc(db, 'users/alice/recipes/r1')));
  assert.deepEqual(snap.data(), { checked: ['row-1'] });
});

test("a user is denied reading another uid's recipe doc", async () => {
  const aliceDb = testEnv.authenticatedContext('alice').firestore();
  await assertSucceeds(setDoc(doc(aliceDb, 'users/alice/recipes/r1'), { checked: [] }));

  const bobDb = testEnv.authenticatedContext('bob').firestore();
  await assertFails(getDoc(doc(bobDb, 'users/alice/recipes/r1')));
});

test("a user is denied writing another uid's recipe doc", async () => {
  const bobDb = testEnv.authenticatedContext('bob').firestore();
  await assertFails(setDoc(doc(bobDb, 'users/alice/recipes/r1'), { checked: [] }));
});

test('an unauthenticated client is denied reading and writing', async () => {
  const anonDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(anonDb, 'users/alice/recipes/r1')));
  await assertFails(setDoc(doc(anonDb, 'users/alice/recipes/r1'), { checked: [] }));
});
