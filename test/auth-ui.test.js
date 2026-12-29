import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { initializeApp } from '@firebase/app';
import { getAuth, connectAuthEmulator, signOut } from '@firebase/auth';
import { requestSignInLink, completeSignInIfLinkPresent } from '../js/auth.js';
import { renderAuthControl, wireAuthControl } from '../js/auth-ui.js';

const PROJECT_ID = 'chef-pete';
const EMULATOR_URL = 'http://127.0.0.1:9099';

let auth;

function makeLocalStoragePolyfill() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

function makeDoc() {
  return new JSDOM('<div id="root"></div>').window.document;
}

before(() => {
  const app = initializeApp({ projectId: PROJECT_ID, apiKey: 'fake-api-key' }, 'auth-ui-test');
  auth = getAuth(app);
  connectAuthEmulator(auth, EMULATOR_URL, { disableWarnings: true });
});

beforeEach(async () => {
  globalThis.localStorage = makeLocalStoragePolyfill();
  await fetch(`${EMULATOR_URL}/emulator/v1/projects/${PROJECT_ID}/accounts`, { method: 'DELETE' });
  await signOut(auth);
});

async function fetchOobLinkFor(email) {
  const res = await fetch(`${EMULATOR_URL}/emulator/v1/projects/${PROJECT_ID}/oobCodes`);
  const { oobCodes } = await res.json();
  const match = [...oobCodes].reverse().find((code) => code.email === email);
  return match?.oobLink;
}

test('renderAuthControl shows the signed-out form when there is no user', () => {
  const doc = makeDoc();
  const container = doc.getElementById('root');
  renderAuthControl(doc, container, auth, null);
  assert.ok(container.querySelector('input[type=email]'));
  assert.match(container.textContent, /Email me a sign-in link/);
});

test('renderAuthControl shows "Signed in as <email>" and a working sign-out button for a real signed-in user', async () => {
  const email = 'frank@example.com';
  await requestSignInLink(auth, email);
  const oobLink = await fetchOobLinkFor(email);
  const user = await completeSignInIfLinkPresent(auth, oobLink);

  const doc = makeDoc();
  const container = doc.getElementById('root');
  renderAuthControl(doc, container, auth, user);
  assert.match(container.textContent, new RegExp(`Signed in as ${email}`));

  const statesSeen = [];
  const unsubscribe = wireAuthControl(doc, container, auth, (u) => statesSeen.push(u ? u.email : null));
  container.querySelector('button').click();
  await new Promise((resolve) => setTimeout(resolve, 200));

  assert.equal(statesSeen[statesSeen.length - 1], null);
  assert.match(container.textContent, /Email me a sign-in link/);
  unsubscribe();
});

test('pasting a sign-in link completes sign-in (iOS: installed PWA and Safari don\'t share storage, so the emailed link often opens in Safari instead of the home-screen app)', async () => {
  const email = 'grace@example.com';
  await requestSignInLink(auth, email);
  const oobLink = await fetchOobLinkFor(email);

  const doc = makeDoc();
  const container = doc.getElementById('root');
  renderAuthControl(doc, container, auth, null);

  const statesSeen = [];
  const unsubscribe = wireAuthControl(doc, container, auth, (u) => statesSeen.push(u ? u.email : null));

  container.querySelector('.paste-link-input').value = oobLink;
  container.querySelector('.paste-link-btn').click();
  await new Promise((resolve) => setTimeout(resolve, 300));

  assert.equal(statesSeen[statesSeen.length - 1], email);
  unsubscribe();
});

test('pasting garbage into the link field shows an error instead of failing silently', async () => {
  const doc = makeDoc();
  const container = doc.getElementById('root');
  renderAuthControl(doc, container, auth, null);

  container.querySelector('.paste-link-input').value = 'not a real link';
  container.querySelector('.paste-link-btn').click();
  await new Promise((resolve) => setTimeout(resolve, 100));

  assert.match(container.querySelector('.auth-status').textContent, /doesn't look like|valid/i);
});
