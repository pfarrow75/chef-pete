import { getFirebaseAuth } from './firebase-client.js';
import { completeSignInIfLinkPresent } from './auth.js';
import { wireAuthControl } from './auth-ui.js';

export async function initSignInPage(doc, auth = getFirebaseAuth(), locationHref = location.href) {
  await auth.authStateReady();
  await completeSignInIfLinkPresent(auth, locationHref).catch((err) => {
    console.error('chefpete: completeSignInIfLinkPresent failed', err);
  });
  wireAuthControl(doc, doc.getElementById('auth-page'), auth);
}

/* c8 ignore start -- exercised only in a real browser, not under node --test */
if (typeof document !== 'undefined' && !globalThis.__CHEFPETE_TEST__) {
  initSignInPage(document).catch((err) => {
    console.error('chefpete: initSignInPage failed', err);
  });
}
/* c8 ignore stop */
