import { signOut } from '@firebase/auth';
import { requestSignInLink, completeSignInIfLinkPresent, onAuthStateChange } from './auth.js';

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

  // On iOS, a tap in Mail always opens Safari, not an installed home-screen
  // PWA — and the two don't share storage, so sign-in "working" in Safari
  // leaves the installed app still signed out. Pasting the link's text
  // (not navigating to it) lets sign-in complete in the app's own storage.
  const pasteLabel = doc.createElement('p');
  pasteLabel.className = 'paste-link-label';
  pasteLabel.textContent = 'Opened the link in Safari instead of this app? Paste it here:';
  const pasteInput = doc.createElement('input');
  pasteInput.type = 'text';
  pasteInput.className = 'paste-link-input';
  pasteInput.placeholder = 'Paste the sign-in link…';
  pasteInput.setAttribute('aria-label', 'Paste the sign-in link');
  const pasteBtn = doc.createElement('button');
  pasteBtn.className = 'paste-link-btn';
  pasteBtn.textContent = 'Complete sign-in';
  pasteBtn.addEventListener('click', () => {
    const link = pasteInput.value.trim();
    if (!link) return;
    completeSignInIfLinkPresent(auth, link)
      .then((user) => {
        if (!user) {
          status.textContent = "That doesn't look like a valid sign-in link.";
        }
      })
      .catch((err) => {
        status.textContent = 'Something went wrong — try again.';
        console.error('chefpete: completeSignInIfLinkPresent (pasted link) failed', err);
      });
  });

  container.append(input, btn, status, pasteLabel, pasteInput, pasteBtn);
}

export function wireAuthControl(doc, container, auth, onChange) {
  return onAuthStateChange(auth, (user) => {
    renderAuthControl(doc, container, auth, user);
    onChange?.(user);
  });
}
