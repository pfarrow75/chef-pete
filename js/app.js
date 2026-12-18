import { filterRecipes, uniqueTags } from './list.js';
import { OFFLINE_MESSAGE, renderMessage } from './render-helpers.js';
import { getFirebaseAuth } from './firebase-client.js';
import { completeSignInIfLinkPresent } from './auth.js';
import { wireAuthControl } from './auth-ui.js';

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
    const card = doc.createElement('a');
    card.href = `recipe.html?id=${encodeURIComponent(recipe.id)}`;
    card.className = 'card';
    card.style.setProperty('--hero', recipe.heroColor);
    const swatch = doc.createElement('span');
    swatch.className = 'swatch';
    const title = doc.createElement('span');
    title.className = 'title';
    title.textContent = recipe.title;
    const tags = doc.createElement('span');
    tags.className = 'tags';
    tags.textContent = recipe.tags.join(', ');
    card.append(swatch, title, tags);
    container.appendChild(card);
  }
}

export async function initApp(doc, fetchImpl) {
  const listEl = doc.getElementById('list');
  const searchEl = doc.getElementById('search');
  const tagsEl = doc.getElementById('tags');

  if (!globalThis.__CHEFPETE_TEST__) {
    const auth = getFirebaseAuth();
    await completeSignInIfLinkPresent(auth, location.href).catch((err) => {
      console.error('chefpete: completeSignInIfLinkPresent failed', err);
    });
    wireAuthControl(doc, doc.getElementById('auth-control'), auth);
  }

  let recipes;
  try {
    const res = await fetchImpl('recipes/index.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    recipes = await res.json();
  } catch {
    renderMessage(doc, listEl, OFFLINE_MESSAGE);
    tagsEl.innerHTML = '';
    return;
  }

  let activeTag = null;

  function refresh() {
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
  }

  searchEl.addEventListener('input', refresh);
  refresh();
}

/* c8 ignore start -- exercised only in a real browser, not under node --test */
if (typeof document !== 'undefined' && !globalThis.__CHEFPETE_TEST__) {
  initApp(document, (...args) => fetch(...args)).catch((err) => {
    console.error('chefpete: initApp failed', err);
  });
}
/* c8 ignore stop */
