import {
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  onAuthStateChanged,
} from '@firebase/auth';

const SIGN_IN_EMAIL_KEY = 'chefpete-sign-in-email';
const CONTINUE_URL = 'https://pfarrow75.github.io/chef-pete/signin.html';

export async function requestSignInLink(auth, email) {
  await sendSignInLinkToEmail(auth, email, {
    url: CONTINUE_URL,
    handleCodeInApp: true,
  });
  localStorage.setItem(SIGN_IN_EMAIL_KEY, email);
}

function defaultPromptForEmail() {
  return globalThis.prompt?.('Enter the email you used to request the sign-in link:') ?? null;
}

export async function completeSignInIfLinkPresent(auth, locationHref, promptForEmail = defaultPromptForEmail) {
  if (!isSignInWithEmailLink(auth, locationHref)) return null;
  // the stored email is only present in the same browser the link was
  // requested in — a link opened elsewhere (a different device, an
  // installed-PWA-vs-Safari storage split on iOS, a cleared localStorage)
  // has no match here, and signInWithEmailLink requires an email
  // (review finding I6) — ask for it instead of failing silently.
  let email = localStorage.getItem(SIGN_IN_EMAIL_KEY);
  if (!email) {
    email = promptForEmail();
    if (!email) return null;
  }
  const { user } = await signInWithEmailLink(auth, email, locationHref);
  localStorage.removeItem(SIGN_IN_EMAIL_KEY);
  return user;
}

export function onAuthStateChange(auth, callback) {
  return onAuthStateChanged(auth, callback);
}
