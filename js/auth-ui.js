import { signOut } from '@firebase/auth';
import { requestSignInLink, onAuthStateChange } from './auth.js';

export function renderAuthControl(doc, container, auth, user) {
  container.innerHTML = '';

  if (user) {
    const span = doc.createElement('span');
    span.textContent = `Signed in as ${user.email} · `;
    const btn = doc.createElement('button');
    btn.textContent = 'Sign out';
    const status = doc.createElement('span');
    status.className = 'auth-status';
    btn.addEventListener('click', () => {
      signOut(auth).catch((err) => {
        status.textContent = 'Could not sign out — try again.';
        console.error('chefpete: signOut failed', err);
      });
    });
    container.append(span, btn, status);
    return;
  }

  const input = doc.createElement('input');
  input.type = 'email';
  input.placeholder = 'you@example.com';
  input.setAttribute('aria-label', 'Email for sign-in link');
  const btn = doc.createElement('button');
  btn.textContent = 'Email me a sign-in link';
  const status = doc.createElement('span');
  status.className = 'auth-status';
  btn.addEventListener('click', () => {
    const email = input.value.trim();
    if (!email) return;
    requestSignInLink(auth, email)
      .then(() => {
        status.textContent = 'Check your email for a sign-in link.';
      })
      .catch((err) => {
        status.textContent = 'Something went wrong — try again.';
        console.error('chefpete: requestSignInLink failed', err);
      });
  });
  container.append(input, btn, status);
}

export function wireAuthControl(doc, container, auth, onChange) {
  return onAuthStateChange(auth, (user) => {
    renderAuthControl(doc, container, auth, user);
    onChange?.(user);
  });
}
