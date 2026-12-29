import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { initializeApp } from '@firebase/app';
import { getAuth, connectAuthEmulator, signOut } from '@firebase/auth';
import { requestSignInLink } from '../js/auth.js';
import { initSignInPage } from '../js/signin.js';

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
  return new JSDOM('<div id="auth-page"></div>').window.document;
}

before(() => {
  const app = initializeApp({ projectId: PROJECT_ID, apiKey: 'fake-api-key' }, 'signin-test');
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

test('initSignInPage renders the signed-out request form when there is no pending link and no user', async () => {
  const doc = makeDoc();
  await initSignInPage(doc, auth, 'https://pfarrow75.github.io/chef-pete/signin.html');
  assert.ok(doc.querySelector('#auth-page input[type=email]'));
  assert.match(doc.getElementById('auth-page').textContent, /Email me a sign-in link/);
});

test('initSignInPage completes sign-in when the current URL is a real sign-in link', async () => {
  const email = 'henry@example.com';
  await requestSignInLink(auth, email);
  const oobLink = await fetchOobLinkFor(email);

  const doc = makeDoc();
  await initSignInPage(doc, auth, oobLink);

  assert.match(doc.getElementById('auth-page').textContent, new RegExp(`Signed in as ${email}`));
});
