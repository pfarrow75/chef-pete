import {
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  onAuthStateChanged,
} from '@firebase/auth';

const SIGN_IN_EMAIL_KEY = 'chefpete-sign-in-email';
const CONTINUE_URL = 'https://pfarrow75.github.io/chef-pete/index.html';

export async function requestSignInLink(auth, email) {
  await sendSignInLinkToEmail(auth, email, {
    url: CONTINUE_URL,
    handleCodeInApp: true,
  });
  localStorage.setItem(SIGN_IN_EMAIL_KEY, email);
}

export async function completeSignInIfLinkPresent(auth, locationHref) {
  if (!isSignInWithEmailLink(auth, locationHref)) return null;
  const email = localStorage.getItem(SIGN_IN_EMAIL_KEY);
  const { user } = await signInWithEmailLink(auth, email, locationHref);
  localStorage.removeItem(SIGN_IN_EMAIL_KEY);
  return user;
}

export function onAuthStateChange(auth, callback) {
  return onAuthStateChanged(auth, callback);
}
