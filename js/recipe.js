import { groupBySection, flattenCombined, renderSteps } from './recipe-view.js';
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

// db/syncStoreModule are passed in rather than imported at module scope so
// the whole Firebase SDK graph (~2.3MB of vendored ES modules) can be
// dynamically imported only when actually needed — a failure anywhere in
// that graph must not blank the page for recipe browsing, which doesn't
// need Firebase at all (review finding I8).
function realSyncStore(db, uid, syncStoreModule) {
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

function renderIngredients(doc, recipe, servings, view, container, checkedSet, syncStore, signedIn) {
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
      const item = renderIngredientRow(doc, row, onToggle);
      // signed out: syncStore is a noop, so a tap would look like it saved
      // and silently persist nothing (review finding I4) — disable instead.
      if (!signedIn) {
        const checkbox = item.querySelector('input[type=checkbox]');
        if (checkbox) checkbox.disabled = true;
      }
      list.appendChild(item);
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

export async function initRecipePage(doc, fetchImpl, search, injectedSyncStore, injectedSignedIn = Boolean(injectedSyncStore)) {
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
  let signedIn = injectedSignedIn;

  function updateInteractivity() {
    const formButton = noteFormContainerEl.querySelector('button');
    const formInput = noteFormContainerEl.querySelector('input');
    if (formButton) formButton.disabled = !signedIn;
    if (formInput) formInput.disabled = !signedIn;
    madeItBtn.disabled = !signedIn;
  }

  if (!injectedSyncStore) {
    try {
      // The whole Firebase SDK graph (~2.3MB of vendored ES modules) is
      // dynamically imported here, not statically at the top of this file,
      // so a failure anywhere in that graph can't blank the page for
      // recipe browsing, which doesn't need Firebase at all (I8). This is
      // also the one place in production where auth/sync actually engage.
      const [{ getFirebaseDb, getFirebaseAuth }, syncStoreModule, { completeSignInIfLinkPresent }, { wireAuthControl }] =
        await Promise.all([
          import('./firebase-client.js'),
          import('./sync-store.js'),
          import('./auth.js'),
          import('./auth-ui.js'),
        ]);

      const auth = getFirebaseAuth();
      // Wait for Auth to finish restoring any persisted session before
      // reading currentUser — otherwise every normal reload renders once
      // signed-out, then again once the session restores (review finding
      // I3's flicker), and reads Firestore anonymously in between.
      await auth.authStateReady();
      // Review Focus #1: resolve any pending sign-in link before the first
      // sync-store read, so it doesn't race an anonymous (denied) request.
      await completeSignInIfLinkPresent(auth, location.href).catch((err) => {
        console.error('chefpete: completeSignInIfLinkPresent failed', err);
      });

      const db = getFirebaseDb();
      signedIn = Boolean(auth.currentUser);
      syncStore = signedIn ? realSyncStore(db, auth.currentUser.uid, syncStoreModule) : noopSyncStore();

      const authEl = doc.getElementById('auth-control');
      wireAuthControl(doc, authEl, auth, (user) => {
        signedIn = Boolean(user);
        syncStore = signedIn ? realSyncStore(db, user.uid, syncStoreModule) : noopSyncStore();
        updateInteractivity();
        refresh().catch((err) => console.error('chefpete: refresh failed', err));
        refreshNotesAndLog().catch((err) => console.error('chefpete: refreshNotesAndLog failed', err));
      });
    } catch (err) {
      console.error('chefpete: Firebase failed to load; sign-in/sync unavailable', err);
    }
  }

  async function refresh() {
    // a failed read degrades to "render everything unchecked" rather than
    // leaving the page dead on a tap (review finding I2).
    const checkedSet = await syncStore.getChecked(recipe.id).catch(() => new Set());
    renderIngredients(doc, recipe, servings, view, ingEl, checkedSet, syncStore, signedIn);
    renderMethod(doc, recipe, servings, methodEl);
    renderWarnings(recipe, servings, warnEl);
    presetsEl.replaceChildren(
      renderServingsPicker(doc, recipe.presets, servings, (preset) => {
        servings = preset;
        refresh().catch((err) => console.error('chefpete: refresh failed', err));
      })
    );
    sectionBtn.setAttribute('aria-pressed', String(view === 'section'));
    shoppingBtn.setAttribute('aria-pressed', String(view === 'shopping'));
  }

  async function refreshNotesAndLog() {
    if (!signedIn) {
      // signed out: syncStore is a noop, so there's nothing real to show —
      // say so instead of rendering an empty list that reads as "your
      // notes were deleted" (review finding I4).
      renderMessage(doc, notesEl, 'Sign in to sync your notes.');
      renderMessage(doc, cookLogEl, "Sign in to track what you've cooked.");
      return;
    }
    notesEl.replaceChildren(renderNoteList(doc, await syncStore.getNotes(recipe.id)));
    renderCookLog(doc, cookLogEl, await syncStore.getCookLog(recipe.id));
  }

  noteFormContainerEl.replaceChildren(
    renderNoteForm(doc, (text) => {
      // Fire the write and refresh independently — don't chain the refresh
      // off the write's promise. A real Firestore write promise only
      // settles once the server acks it; offline, that never happens, so
      // chaining would mean the note never appears even though the local
      // cache already has it (review finding C1).
      syncStore.addNote(recipe.id, text).catch((err) => {
        console.error('chefpete: addNote failed', err);
      });
      refreshNotesAndLog().catch((err) => {
        console.error('chefpete: refreshNotesAndLog failed', err);
      });
    })
  );
  updateInteractivity();

  madeItBtn.addEventListener('click', () => {
    syncStore.logCookedToday(recipe.id, servings).catch((err) => {
      madeItStatusEl.textContent = 'Something went wrong.';
      console.error('chefpete: logCookedToday failed', err);
    });
    madeItStatusEl.textContent = 'Logged!';
    refreshNotesAndLog().catch((err) => {
      console.error('chefpete: refreshNotesAndLog failed', err);
    });
  });

  sectionBtn.addEventListener('click', () => {
    view = 'section';
    refresh().catch((err) => console.error('chefpete: refresh failed', err));
  });
  shoppingBtn.addEventListener('click', () => {
    view = 'shopping';
    refresh().catch((err) => console.error('chefpete: refresh failed', err));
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
