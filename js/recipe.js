import { groupBySection, flattenCombined, renderSteps } from './recipe-view.js';
import * as syncStoreModule from './sync-store.js';
import { getFirebaseDb, getFirebaseAuth } from './firebase-client.js';
import { completeSignInIfLinkPresent } from './auth.js';
import { wireAuthControl } from './auth-ui.js';
import { OFFLINE_MESSAGE, renderMessage } from './render-helpers.js';
import { getRecipe } from './recipe-data.js';
import { renderIngredientRow } from './components/ingredient-row.js';
import { renderServingsPicker } from './components/servings-picker.js';
import { renderNoteList, renderNoteForm } from './components/notes.js';

function noopSyncStore() {
  return {
    getChecked: async () => new Set(),
    setChecked: async () => {},
    getNotes: async () => [],
    addNote: async () => {},
    getCookLog: async () => [],
    logCookedToday: async () => {},
  };
}

function realSyncStore(uid) {
  const db = getFirebaseDb();
  return {
    getChecked: (recipeId) => syncStoreModule.getChecked(db, uid, recipeId),
    setChecked: (recipeId, rowId, checked) => syncStoreModule.setChecked(db, uid, recipeId, rowId, checked),
    getNotes: (recipeId) => syncStoreModule.getNotes(db, uid, recipeId),
    addNote: (recipeId, text) => syncStoreModule.addNote(db, uid, recipeId, text),
    getCookLog: (recipeId) => syncStoreModule.getCookLog(db, uid, recipeId),
    logCookedToday: (recipeId, people) => syncStoreModule.logCookedToday(db, uid, recipeId, people),
  };
}

function applicableWarnings(recipe, servings) {
  return recipe.warnings.filter(
    (w) => servings >= w.minServings && (w.maxServings === null || servings <= w.maxServings)
  );
}

function renderIngredients(doc, recipe, servings, view, container, checkedSet, syncStore) {
  container.innerHTML = '';
  const groups = view === 'shopping'
    ? [{ name: null, rows: flattenCombined(recipe, servings, checkedSet) }]
    : groupBySection(recipe, servings, checkedSet);

  for (const group of groups) {
    if (group.name) {
      const heading = doc.createElement('div');
      heading.className = 'section-heading';
      heading.textContent = recipe.optionalSections.includes(group.name)
        ? `${group.name} (optional)`
        : group.name;
      container.appendChild(heading);
    }
    const list = doc.createElement('ul');
    list.className = 'ing-list';
    for (const row of group.rows) {
      const onToggle = (checked) => {
        for (const rowId of row.rowIds) {
          syncStore.setChecked(recipe.id, rowId, checked).catch((err) => {
            console.error('chefpete: setChecked failed', err);
          });
        }
      };
      list.appendChild(renderIngredientRow(doc, row, onToggle));
    }
    container.appendChild(list);
  }
}

function renderMethod(doc, recipe, servings, container) {
  container.innerHTML = '';
  const list = doc.createElement('ol');
  for (const step of renderSteps(recipe, servings)) {
    const item = doc.createElement('li');
    item.textContent = step;
    list.appendChild(item);
  }
  container.appendChild(list);
}

function renderWarnings(recipe, servings, container) {
  const matches = applicableWarnings(recipe, servings);
  container.hidden = matches.length === 0;
  container.textContent = matches.map((w) => w.message).join(' ');
}

function renderCookLog(doc, container, log) {
  container.innerHTML = '';
  for (const entry of log) {
    const li = doc.createElement('li');
    const date = new Date(entry.date).toLocaleDateString();
    li.textContent = `Cooked for ${entry.people} on ${date}`;
    container.appendChild(li);
  }
}

export async function initRecipePage(doc, fetchImpl, search, injectedSyncStore) {
  const id = new URLSearchParams(search).get('id');
  const titleEl = doc.getElementById('title');
  const ledeEl = doc.getElementById('lede');
  const metaEl = doc.getElementById('meta');
  const presetsEl = doc.getElementById('presets');
  const ingEl = doc.getElementById('ingredients');
  const methodEl = doc.getElementById('method');
  const warnEl = doc.getElementById('warnings');
  const sectionBtn = doc.getElementById('view-section');
  const shoppingBtn = doc.getElementById('view-shopping');
  const notesEl = doc.getElementById('notes');
  const noteFormContainerEl = doc.getElementById('note-form-container');
  const cookLogEl = doc.getElementById('cook-log');
  const madeItBtn = doc.getElementById('made-it-btn');
  const madeItStatusEl = doc.getElementById('made-it-status');

  let recipe;
  try {
    if (!id) throw new Error('no recipe id in URL');
    recipe = await getRecipe(fetchImpl, id);
  } catch {
    renderMessage(doc, ingEl, OFFLINE_MESSAGE);
    methodEl.innerHTML = '';
    presetsEl.innerHTML = '';
    warnEl.hidden = true;
    return;
  }

  titleEl.textContent = recipe.title;
  doc.title = recipe.title;
  doc.documentElement.style.setProperty('--hero', recipe.heroColor);
  doc.documentElement.style.setProperty('--accent', recipe.accentColor);
  ledeEl.textContent = recipe.lede;
  metaEl.innerHTML = '';
  for (const fact of recipe.meta) {
    const li = doc.createElement('li');
    li.textContent = fact;
    metaEl.appendChild(li);
  }

  let servings = recipe.startServings;
  let view = 'section';
  let syncStore = injectedSyncStore ?? noopSyncStore();

  if (!injectedSyncStore) {
    const auth = getFirebaseAuth();
    // Review Focus #1: resolve any pending sign-in before the first
    // sync-store read, so it doesn't race an anonymous (denied) request.
    await completeSignInIfLinkPresent(auth, location.href).catch((err) => {
      console.error('chefpete: completeSignInIfLinkPresent failed', err);
    });
    syncStore = auth.currentUser ? realSyncStore(auth.currentUser.uid) : noopSyncStore();
    const authEl = doc.getElementById('auth-control');
    wireAuthControl(doc, authEl, auth, (user) => {
      syncStore = user ? realSyncStore(user.uid) : noopSyncStore();
      refresh();
      refreshNotesAndLog();
    });
  }

  async function refresh() {
    const checkedSet = await syncStore.getChecked(recipe.id);
    renderIngredients(doc, recipe, servings, view, ingEl, checkedSet, syncStore);
    renderMethod(doc, recipe, servings, methodEl);
    renderWarnings(recipe, servings, warnEl);
    presetsEl.replaceChildren(
      renderServingsPicker(doc, recipe.presets, servings, (preset) => {
        servings = preset;
        refresh();
      })
    );
    sectionBtn.setAttribute('aria-pressed', String(view === 'section'));
    shoppingBtn.setAttribute('aria-pressed', String(view === 'shopping'));
  }

  async function refreshNotesAndLog() {
    notesEl.replaceChildren(renderNoteList(doc, await syncStore.getNotes(recipe.id)));
    renderCookLog(doc, cookLogEl, await syncStore.getCookLog(recipe.id));
  }

  noteFormContainerEl.replaceChildren(
    renderNoteForm(doc, (text) => {
      syncStore.addNote(recipe.id, text).then(refreshNotesAndLog).catch((err) => {
        console.error('chefpete: addNote failed', err);
      });
    })
  );

  madeItBtn.addEventListener('click', () => {
    syncStore
      .logCookedToday(recipe.id, servings)
      .then(() => {
        madeItStatusEl.textContent = 'Logged!';
        return refreshNotesAndLog();
      })
      .catch((err) => {
        madeItStatusEl.textContent = 'Something went wrong.';
        console.error('chefpete: logCookedToday failed', err);
      });
  });

  sectionBtn.addEventListener('click', () => {
    view = 'section';
    refresh();
  });
  shoppingBtn.addEventListener('click', () => {
    view = 'shopping';
    refresh();
  });

  await refresh();
  await refreshNotesAndLog();
}

/* c8 ignore start -- exercised only in a real browser, not under node --test */
if (typeof document !== 'undefined' && !globalThis.__CHEFPETE_TEST__) {
  initRecipePage(document, (...args) => fetch(...args), location.search).catch((err) => {
    console.error('chefpete: initRecipePage failed', err);
  });
}
/* c8 ignore stop */
