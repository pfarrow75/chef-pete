import { isRecipeRequest, shellMatchOptions } from './js/sw-routes.js';

// Bump this on any change to a shipped shell file (css/js/html/fonts) —
// the cache is named from it, so a new version re-installs and replaces
// the old cached files. Without this, an installed phone never sees a fix
// (review finding I6).
const VERSION = 'v12';
const SHELL_CACHE = `chefpete-shell-${VERSION}`;
const RECIPE_CACHE = 'chefpete-recipes-v1';

const SHELL_FILES = [
  './',
  'index.html',
  'recipe.html',
  'signin.html',
  'manifest.webmanifest',
  'css/base.css',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/app.js',
  'js/recipe.js',
  'js/list.js',
  'js/recipe-view.js',
  'js/scale.js',
  'js/sync-store.js',
  'js/schema.js',
  'js/sw-routes.js',
  'js/render-helpers.js',
  'js/firebase-config.js',
  'js/firebase-client.js',
  'js/auth.js',
  'js/auth-ui.js',
  'js/signin.js',
  'js/recipe-data.js',
  'js/components/card.js',
  'js/components/ingredient-row.js',
  'js/components/servings-picker.js',
  'js/components/notes.js',
  'js/components/tag-filter.js',
  'fonts/archivo-800.woff2',
  'fonts/inter-400.woff2',
  'fonts/inter-600.woff2',
  'vendor/firebase/app/index.esm.js',
  'vendor/firebase/auth/index.js',
  'vendor/firebase/auth/index-C5ZymWcx.js',
  'vendor/firebase/firestore/index.esm.js',
  'vendor/firebase/firestore/common-DULEIZTY.esm.js',
  'vendor/firebase/component/index.esm.js',
  'vendor/firebase/logger/index.esm.js',
  'vendor/firebase/util/index.esm.js',
  'vendor/firebase/util/postinstall.mjs',
  'vendor/firebase/idb/index.js',
  'vendor/firebase/idb/wrap-idb-value.js',
  'vendor/firebase/tslib/tslib.es6.js',
  'vendor/firebase/webchannel-wrapper/bloom-blob.js',
  'vendor/firebase/webchannel-wrapper/webchannel-blob.js',
  'vendor/firebase/re2js/index.js',
];

async function recipeFiles() {
  try {
    const res = await fetch('recipes/index.json');
    const index = await res.json();
    return ['recipes/index.json', ...index.map((r) => `recipes/${r.id}.json`)];
  } catch {
    return ['recipes/index.json'];
  }
}

async function addAllSettled(cache, urls) {
  const results = await Promise.allSettled(urls.map((url) => cache.add(url)));
  const failed = results
    .map((result, i) => (result.status === 'rejected' ? urls[i] : null))
    .filter(Boolean);
  if (failed.length) {
    console.warn('chefpete sw: failed to cache', failed);
  }
  return failed;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shellCache = await caches.open(SHELL_CACHE);
      // the shell is the app itself — every file here must be present, or
      // the install fails loudly rather than shipping a half-working app.
      await shellCache.addAll(SHELL_FILES);

      const recipeCache = await caches.open(RECIPE_CACHE);
      // recipe files are best-effort: one bad id shouldn't block the whole
      // install (review finding I11 — addAll was previously all-or-nothing).
      await addAllSettled(recipeCache, await recipeFiles());
    })()
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((name) => name !== SHELL_CACHE && name !== RECIPE_CACHE)
          .map((name) => caches.delete(name))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (isRecipeRequest(request.url)) {
    // network-first, falling back to cache, so a later recipe edit shows up
    // online but the app still works fully offline.
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(RECIPE_CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || Response.error();
        })
    );
    return;
  }

  // shell files: cache-first, ignoring the query string — recipe.html?id=X
  // must still hit the precached "recipe.html" entry (review finding C1).
  event.respondWith(
    caches.match(request, shellMatchOptions(request.url)).then((cached) => cached || fetch(request))
  );
});
