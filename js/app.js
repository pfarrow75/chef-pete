import { filterRecipes, uniqueTags } from './list.js';
import { OFFLINE_MESSAGE, renderMessage } from './render-helpers.js';
import { getRecipeIndex } from './recipe-data.js';
import { renderRecipeCard } from './components/card.js';

function renderTags(doc, tags, container, onPick, active) {
  container.innerHTML = '';
  const allBtn = doc.createElement('button');
  allBtn.textContent = 'All';
  allBtn.setAttribute('aria-pressed', String(!active));
  allBtn.addEventListener('click', () => onPick(null));
  container.appendChild(allBtn);
  for (const tag of tags) {
    const btn = doc.createElement('button');
    btn.textContent = tag;
    btn.setAttribute('aria-pressed', String(tag === active));
    btn.addEventListener('click', () => onPick(tag));
    container.appendChild(btn);
  }
}

function renderCards(doc, recipes, container) {
  container.innerHTML = '';
  if (recipes.length === 0) {
    renderMessage(doc, container, 'No recipes match.');
    return;
  }
  for (const recipe of recipes) {
    container.appendChild(renderRecipeCard(doc, recipe));
  }
}

export async function initApp(doc, fetchImpl) {
  const listEl = doc.getElementById('list');
  const searchEl = doc.getElementById('search');
  const tagsEl = doc.getElementById('tags');

  let recipes;
  try {
    recipes = await getRecipeIndex(fetchImpl);
  } catch {
    renderMessage(doc, listEl, OFFLINE_MESSAGE);
    tagsEl.innerHTML = '';
    recipes = null;
  }

  if (recipes) {
    let activeTag = null;

    const refresh = () => {
      const filtered = filterRecipes(recipes, { query: searchEl.value, tag: activeTag });
      renderCards(doc, filtered, listEl);
      renderTags(
        doc,
        uniqueTags(recipes),
        tagsEl,
        (tag) => {
          activeTag = tag;
          refresh();
        },
        activeTag
      );
    };

    searchEl.addEventListener('input', refresh);
    refresh();
  }

  if (!globalThis.__CHEFPETE_TEST__) {
    // Dynamically imported, and after recipe browsing is already up, so a
    // failure anywhere in Firebase's ~2.3MB module graph can't blank the
    // page for recipe browsing, which doesn't need it (review finding I8).
    try {
      const [{ getFirebaseAuth }, { completeSignInIfLinkPresent }, { wireAuthControl }] = await Promise.all([
        import('./firebase-client.js'),
        import('./auth.js'),
        import('./auth-ui.js'),
      ]);
      const auth = getFirebaseAuth();
      await auth.authStateReady();
      await completeSignInIfLinkPresent(auth, location.href).catch((err) => {
        console.error('chefpete: completeSignInIfLinkPresent failed', err);
      });
      wireAuthControl(doc, doc.getElementById('auth-control'), auth);
    } catch (err) {
      console.error('chefpete: Firebase failed to load; sign-in unavailable', err);
    }
  }
}

/* c8 ignore start -- exercised only in a real browser, not under node --test */
if (typeof document !== 'undefined' && !globalThis.__CHEFPETE_TEST__) {
  initApp(document, (...args) => fetch(...args)).catch((err) => {
    console.error('chefpete: initApp failed', err);
  });
}
/* c8 ignore stop */
