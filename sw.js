const SHELL_CACHE = 'chefpete-shell-v2';
const RECIPE_CACHE = 'chefpete-recipes-v1';

const SHELL_FILES = [
  './',
  'index.html',
  'recipe.html',
  'manifest.webmanifest',
  'css/base.css',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/app.js',
  'js/recipe.js',
  'js/list.js',
  'js/recipe-view.js',
  'js/scale.js',
  'js/store.js',
  'js/schema.js',
  'fonts/archivo-800.woff2',
  'fonts/inter-400.woff2',
  'fonts/inter-600.woff2',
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

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const shellCache = await caches.open(SHELL_CACHE);
      await shellCache.addAll(SHELL_FILES);
      const recipeCache = await caches.open(RECIPE_CACHE);
      await recipeCache.addAll(await recipeFiles());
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

function isRecipeRequest(url) {
  return new URL(url).pathname.includes('/recipes/');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (isRecipeRequest(request.url)) {
    // network-first, falling back to cache, so a later recipe edit shows up online
    // but the app still works fully offline.
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(RECIPE_CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // shell files: cache-first
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request)));
});
