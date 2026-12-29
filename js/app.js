import { filterRecipes, uniqueTags } from './list.js';
import { OFFLINE_MESSAGE, renderMessage } from './render-helpers.js';
import { getRecipeIndex } from './recipe-data.js';
import { renderRecipeCard } from './components/card.js';
import { renderTagFilter } from './components/tag-filter.js';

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
      tagsEl.replaceChildren(
        renderTagFilter(doc, uniqueTags(recipes), activeTag, (tag) => {
          activeTag = tag;
          refresh();
        })
      );
    };

    searchEl.addEventListener('input', refresh);
    refresh();
  }

  if (!globalThis.__CHEFPETE_TEST__) {
    // Dynamically imported, and after recipe browsing is already up, so a
    // failure anywhere in Firebase's ~2.3MB module graph can't blank the
    // page for recipe browsing, which doesn't need it (review finding I8).
    // Sign-in itself lives entirely on its own page (signin.html) now —
    // this just reflects current status on the small account icon.
    try {
      const [{ getFirebaseAuth }, { onAuthStateChange }] = await Promise.all([
        import('./firebase-client.js'),
        import('./auth.js'),
      ]);
      const auth = getFirebaseAuth();
      await auth.authStateReady();
      const accountIcon = doc.getElementById('account-icon');
      onAuthStateChange(auth, (user) => {
        if (!accountIcon) return;
        accountIcon.classList.toggle('signed-in', Boolean(user));
        accountIcon.setAttribute('aria-label', user ? `Account — signed in as ${user.email}` : 'Sign in');
      });
    } catch (err) {
      console.error('chefpete: Firebase failed to load; account status unavailable', err);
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
