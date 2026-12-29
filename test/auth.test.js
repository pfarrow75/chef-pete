import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp } from '@firebase/app';
import { getAuth, connectAuthEmulator, signOut } from '@firebase/auth';
import {
  requestSignInLink,
  completeSignInIfLinkPresent,
  onAuthStateChange,
} from '../js/auth.js';

const PROJECT_ID = 'chef-pete';
const EMULATOR_URL = 'http://127.0.0.1:9099';
const CONTINUE_URL = 'https://pfarrow75.github.io/chef-pete/signin.html';

let auth;

function makeLocalStoragePolyfill() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

before(() => {
  const app = initializeApp({ projectId: PROJECT_ID, apiKey: 'fake-api-key' }, 'auth-test');
  auth = getAuth(app);
  connectAuthEmulator(auth, EMULATOR_URL, { disableWarnings: true });
});

beforeEach(async () => {
  globalThis.localStorage = makeLocalStoragePolyfill();
  await fetch(`${EMULATOR_URL}/emulator/v1/projects/${PROJECT_ID}/accounts`, { method: 'DELETE' });
  await signOut(auth); // the emulator's accounts are now gone, but the in-memory auth instance still thinks it's signed in from the last test until this resolves
});

async function fetchOobLinkFor(email) {
  const res = await fetch(`${EMULATOR_URL}/emulator/v1/projects/${PROJECT_ID}/oobCodes`);
  const { oobCodes } = await res.json();
  const match = [...oobCodes].reverse().find((code) => code.email === email);
  return match?.oobLink;
}

test('requestSignInLink calls sendSignInLinkToEmail with the real deployed origin as the continue URL', async () => {
  const email = 'alice@example.com';
  await requestSignInLink(auth, email);

  const res = await fetch(`${EMULATOR_URL}/emulator/v1/projects/${PROJECT_ID}/oobCodes`);
  const { oobCodes } = await res.json();
  const match = oobCodes.find((code) => code.email === email);

  assert.ok(match, 'expected a pending oob code for the requested email');
  assert.match(match.oobLink, new RegExp(`continueUrl=${encodeURIComponent(CONTINUE_URL)}`));
});

test('completeSignInIfLinkPresent returns null for a URL with no sign-in-link params', async () => {
  const result = await completeSignInIfLinkPresent(auth, 'https://pfarrow75.github.io/chef-pete/signin.html');
  assert.equal(result, null);
});

test('completeSignInIfLinkPresent completes a real sign-in given the emulator-issued link', async () => {
  const email = 'bob@example.com';
  await requestSignInLink(auth, email);
  const oobLink = await fetchOobLinkFor(email);
  assert.ok(oobLink, 'expected the emulator to have logged an oob link');

  const user = await completeSignInIfLinkPresent(auth, oobLink);

  assert.ok(user);
  assert.equal(user.email, email);
});

test('completeSignInIfLinkPresent prompts for the email when none is stored (review finding I6 — e.g. the link is opened in a different browser/device)', async () => {
  const email = 'dave@example.com';
  await requestSignInLink(auth, email);
  const oobLink = await fetchOobLinkFor(email);
  localStorage.removeItem('chefpete-sign-in-email'); // simulate a different browser/device

  let prompted = false;
  const user = await completeSignInIfLinkPresent(auth, oobLink, () => {
    prompted = true;
    return email;
  });

  assert.equal(prompted, true);
  assert.ok(user);
  assert.equal(user.email, email);
});

test('completeSignInIfLinkPresent returns null (not a throw) if the user declines the email prompt', async () => {
  const email = 'erin@example.com';
  await requestSignInLink(auth, email);
  const oobLink = await fetchOobLinkFor(email);
  localStorage.removeItem('chefpete-sign-in-email');

  const result = await completeSignInIfLinkPresent(auth, oobLink, () => null);

  assert.equal(result, null);
});

test('onAuthStateChange fires once immediately, then again once sign-in resolves', async () => {
  const email = 'carol@example.com';
  const states = [];
  const unsubscribe = onAuthStateChange(auth, (user) => {
    states.push(user ? user.email : null);
  });

  await requestSignInLink(auth, email);
  const oobLink = await fetchOobLinkFor(email);
  await completeSignInIfLinkPresent(auth, oobLink);

  assert.equal(states[0], null);
  assert.equal(states[states.length - 1], email);

  unsubscribe();
});
