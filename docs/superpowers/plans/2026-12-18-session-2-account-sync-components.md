# Session 2: Account/Sync + Components Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Firebase email-link sign-in with offline-first Firestore sync for checklist state, recipe notes, and a "made it" cook log — then, as a final cleanup pass, refactor the DOM-wiring code from one-off procedural rendering into small reusable components, and make the recipe data-loading layer storage-agnostic (still backed by one JSON file per recipe today, but no longer assumed by the UI layer).

**Architecture:** Firebase's modular JS SDK (app/auth/firestore + its `component`/`logger`/`util`/`idb` dependencies) is vendored as static ES module files under `/vendor/firebase/` and wired in via a browser-native `<script type="importmap">` — no bundler, no CDN dependency at runtime, fully cacheable by the service worker like every other shipped file. Firestore is the single source of truth for synced data (`users/{uid}/recipes/{recipeId}` for checklist state, `.../notes/{noteId}`, `.../cookLog/{logId}`); Firestore's own built-in IndexedDB persistence (`persistentLocalCache`) gives offline-first reads/writes for free, queued and sent when a connection returns. `localStorage` (Session 1's `js/store.js`) is retired in favor of this.

**Tech Stack:** Firebase Auth (email-link/passwordless) + Cloud Firestore, vendored (not CDN-loaded) ES modules, import maps, `node --test` + `jsdom` (already in place).

**Spec:** "Chef Pete app plan" doc — https://claude.ai/artifact/69Qdg1rRpDswhTNUdcu8bs ("Account and sync", "Recipe notes", Data model's Note/Cook log rows) — and Session 1's plan/ledger for established conventions this one continues (push-to-main, public repo, $0/month, no bundler).

## Global Constraints

- $0/month: Firestore free tier (Spark plan) only — no Cloud Functions, no paid APIs. Confirmed free-tier on project creation (`"freeTier": true"`).
- No bundler for shipped code, same as Session 1 — the Firebase SDK is vendored as plain ES modules + an import map, not a CDN `<script src>` and not a bundled output.
- Firebase project: `chef-pete` (Firestore native-mode database created; Auth email-link enabled with `passwordRequired: false`; authorized domains include `pfarrow75.github.io`; Web app registered, `appId: 1:426484247432:web:8b8d4cd8710460f4d8a83d`).
- Every Firestore document any client can reach must be scoped under `users/{uid}/...` and rules must check `request.auth.uid == uid` — this is a single-user app today, but the rule is written as if it weren't, since "single user" is a fact about usage, not something to special-case in the security model.
- This sandbox has no root access, so the Firebase emulator suite (which needs a JVM) runs on a portable Java 25 JRE installed under `~/.local/java` (not a system package) — `firebase.json`'s `emulators` block configures Firestore (8080) + Auth (9099) + the Emulator UI (4000). `js/sync-store.js` and `js/auth.js` still take their Firestore/Auth instance as an injected parameter (defaulting to the real `getFirebaseDb()`/`getFirebaseAuth()`), so Tasks 3/4's tests run against the **real emulator** via `@firebase/rules-unit-testing`, not a hand-written fake — this is what lets Task 2's security rules get a real, automated test instead of only a manual console check.
- Sign-in is passwordless email-link only (Session 1's grilling decision — avoids the $99/yr Apple Developer trap of Sign in with Apple).
- `js/store.js` (Session 1's localStorage-only checklist persistence) is retired this session, replaced by the Firestore-backed layer — delete it once nothing imports it.

## Review Focus

1. Firebase SDK initialization must not block the app when offline on first load before auth state is known — Firestore's offline persistence has to actually engage, not throw and leave the page blank (the same class of bug as Session 1's Review Focus #4, in a new spot). *(Task 2)*
2. A checklist toggle, a note, or a "made it" log made while offline must be visible immediately (optimistic local read) and must not be lost or duplicated once connectivity returns and Firestore's queued write flushes. *(Task 3, Task 5)*
3. Security rules must refuse a request for another UID's data — not just "happen to" because no other UID exists yet. *(Task 2)*
4. The components refactor (Task 7) must not change any user-visible behavior — every Session 1 test (61 of them) and every new Session 2 test must still pass unmodified in assertions (only internal wiring changes).
5. Signing out (or a session expiring) must leave the app still usable read-only from the last-synced local cache, not blank — offline-first doesn't stop being a requirement just because sync was added.

---

## File Structure

```
/vendor/firebase/app/...            vendored @firebase/app ESM build
/vendor/firebase/auth/...           vendored @firebase/auth ESM build
/vendor/firebase/firestore/...      vendored @firebase/firestore ESM build
/vendor/firebase/component/...      vendored @firebase/component ESM build
/vendor/firebase/logger/...         vendored @firebase/logger ESM build
/vendor/firebase/util/...           vendored @firebase/util ESM build
/vendor/firebase/idb/...            vendored idb ESM build
/js/firebase-config.js              the public Web app config object (apiKey etc. — not a secret; see Task 1)
/js/firebase-client.js              initializeApp/getAuth/getFirestore, one shared instance
/js/auth.js                         sendSignInLinkToEmail / isSignInWithEmailLink / signInWithEmailLink, auth-state observable
/js/sync-store.js                   replaces js/store.js — getChecked/setChecked (now Firestore-backed) + addNote/getNotes + logCookedToday/getCookLog
/js/components/card.js              extracted from app.js: renderRecipeCard(doc, recipe) -> HTMLElement
/js/components/ingredient-row.js    extracted from recipe.js: renderIngredientRow(doc, row, onToggle) -> HTMLElement
/js/components/servings-picker.js   extracted from recipe.js: renderServingsPicker(doc, presets, current, onPick) -> HTMLElement
/js/components/notes.js             new: renderNoteList / renderNoteForm
/js/recipe-data.js                  new thin data-access module: getRecipeIndex(fetchImpl), getRecipe(fetchImpl, id) — the one place that knows recipes come from recipes/*.json; UI components never call fetch() directly (this is the storage-agnostic seam)
/index.html, /recipe.html           updated: importmap, sign-in UI, notes UI, "made it" button
/sw.js                              updated: vendor/firebase/** added to SHELL_FILES, VERSION bumped
/firestore.rules                    real rules replacing Session 1's deny-all placeholder
/test/sync-store.test.js
/test/auth.test.js
/test/components/*.test.js
/test/recipe-data.test.js
```

---

### Task 1: Vendor the Firebase SDK and wire up the client

**Files:**
- Create: `vendor/firebase/**` (copied from `node_modules/@firebase/{app,auth,firestore,component,logger,util}/dist/esm/**` and `node_modules/idb/build/**` — whole directories, not cherry-picked files, so no relative sibling-chunk import is missed), `js/firebase-config.js`, `js/firebase-client.js`
- Modify: `index.html`, `recipe.html` (add `<script type="importmap">`), `sw.js` (add vendored files to `SHELL_FILES`, bump `VERSION`)

**Interfaces:**
- Produces: `js/firebase-client.js` exports `getFirebaseApp()`, `getFirebaseAuth()`, `getFirebaseDb()` — each a singleton, lazily initialized on first call.

Import map (exact bare specifiers every subsequent task relies on — verified against this project's actual installed versions by tracing every real import, not just each package's top-level "browser"/"module" field, since the firestore bundle pulls in four more bare specifiers than that field alone reveals):
```
{"imports": {
  "@firebase/app": "./vendor/firebase/app/index.esm.js",
  "@firebase/auth": "./vendor/firebase/auth/index.js",
  "@firebase/firestore": "./vendor/firebase/firestore/index.esm.js",
  "@firebase/component": "./vendor/firebase/component/index.esm.js",
  "@firebase/logger": "./vendor/firebase/logger/index.esm.js",
  "@firebase/util": "./vendor/firebase/util/index.esm.js",
  "idb": "./vendor/firebase/idb/index.js",
  "tslib": "./vendor/firebase/tslib/tslib.es6.js",
  "@firebase/webchannel-wrapper/bloom-blob": "./vendor/firebase/webchannel-wrapper/bloom-blob.js",
  "@firebase/webchannel-wrapper/webchannel-blob": "./vendor/firebase/webchannel-wrapper/webchannel-blob.js",
  "re2js": "./vendor/firebase/re2js/index.js"
}}
```
Copy only the exact files each bare specifier's real import chain touches (traced by grepping every candidate file for bare-specifier imports), not whole `dist/` directories — those contain unused node/cjs/rn/test variants and run into tens of MB per package for auth/firestore. The files actually needed: `@firebase/app/dist/esm/index.esm.js`; `@firebase/auth/dist/esm/{index.js,index-C5ZymWcx.js}`; `@firebase/firestore/dist/{index.esm.js,common-DULEIZTY.esm.js}` (exact chunk-hash filename — reverify it hasn't changed if the installed version differs); `@firebase/component/dist/esm/index.esm.js`; `@firebase/logger/dist/esm/index.esm.js`; `@firebase/util/dist/{index.esm.js,postinstall.mjs}`; `idb/build/{index.js,wrap-idb-value.js}`; `tslib/tslib.es6.js`; `@firebase/webchannel-wrapper/dist/{bloom-blob,webchannel-blob}/esm/*_es2018.js`; `re2js/build/index.js`. Total: ~2.3MB. Do not rename any file.

`js/firebase-config.js` is the plain object from `firebase apps:sdkconfig WEB 1:426484247432:web:8b8d4cd8710460f4d8a83d` (already fetched this session — `projectId: "chef-pete"`, `appId: "1:426484247432:web:8b8d4cd8710460f4d8a83d"`, `apiKey: "***REDACTED-FIREBASE-API-KEY***"`, `authDomain: "chef-pete.firebaseapp.com"`, `storageBucket: "chef-pete.firebasestorage.app"`, `messagingSenderId: "426484247432"`). This key is public-by-design (Firebase's security model is rules + auth, not a hidden API key) — committing it is correct, not a leak.

`js/firebase-client.js` initializes Firestore with `persistentLocalCache()` (offline IndexedDB persistence) — this is what makes Review Focus #1/#2 possible; using the plain in-memory default would silently drop offline capability.

- [ ] **Step 1: Vendor the files** per the exact file list above. Verify: `du -sh vendor/firebase` reports roughly 2–2.5 MB; no step here is unit-testable (it's copying static assets), verified instead by Task 2's integration test actually importing through the map.
- [ ] **Step 2: Write `js/firebase-config.js`** exporting the config object above as the default export.
- [ ] **Step 3: Write `js/firebase-client.js`** per the Interfaces block, using `initializeApp`, `initializeFirestore` with `persistentLocalCache({tabManager: persistentSingleTabManager()})`, and `getAuth`.
- [ ] **Step 4: Add the import map to both HTML files**, before the page's own `<script type="module">` tag (import maps must precede any module script that uses them).
- [ ] **Step 5: Add every vendored file plus `js/firebase-config.js`/`js/firebase-client.js` to `sw.js`'s `SHELL_FILES`, bump `VERSION`.**
- [ ] **Step 6: Manual verify** — open the app in a browser, confirm no console errors resolving `@firebase/*` imports (Review Focus #1's prerequisite — if this step fails, nothing downstream can work). Flagged, like Session 1's manual-verify steps, as needing Peter's browser since none is available in this sandbox.
- [ ] **Step 7: Commit.**

---

### Task 2: Firestore security rules + data model

**Files:**
- Modify: `firestore.rules` (replace Session 1's deny-all placeholder)
- Create: `test/firestore-rules.test.js` (via `@firebase/rules-unit-testing` against the local emulator)

**Interfaces:**
- Produces: deployed rules enforcing the schema below; consumed by every write in Task 3.

Collections (all under `users/{uid}/`, `uid` = the signed-in user's Firebase Auth UID):
```
users/{uid}/recipes/{recipeId}            { checked: string[] }              // replaces Session 1's localStorage checklist
users/{uid}/recipes/{recipeId}/notes/{noteId}     { text: string, date: string (ISO) }
users/{uid}/recipes/{recipeId}/cookLog/{logId}    { date: string (ISO), people: number }
```

Rules (exact — this is the Review Focus #3 enforcement):
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

- [ ] **Step 1: Add `@firebase/rules-unit-testing` as a dev dependency.**
- [ ] **Step 2: Write failing tests** in `test/firestore-rules.test.js` against `firebase emulators:exec` (or a test-level `initializeTestEnvironment`/`assertSucceeds`/`assertFails` setup pointed at the already-running emulator — pin whichever this task's implementer finds reliable in this harness, since `rules-unit-testing`'s API has shifted across SDK versions; the test's *behavior*, not its exact setup call, is what's pinned): an authenticated UID A can read/write `users/A/recipes/x`; UID A is denied reading or writing `users/B/recipes/x`; an unauthenticated client is denied both.
- [ ] **Step 3: Run against the emulator with the still-deny-all rules, verify they fail.**
- [ ] **Step 4: Write the real rules** above.
- [ ] **Step 5: Run, verify pass.**
- [ ] **Step 6: Deploy** — `firebase deploy --only firestore:rules` (a real external effect on the live project — confirm before running if anything about the rules changed from what's shown above).
- [ ] **Step 7: Commit.**

---

### Task 3: `js/sync-store.js` — offline-first Firestore read/write layer

**Files:**
- Create: `js/sync-store.js`, `test/sync-store.test.js`
- Delete: `js/store.js`, `test/store.test.js` (superseded)

**Interfaces:**
- Consumes: a Firestore-like `db` object — in production, `getFirebaseDb()` (Task 1); in tests, a real Firestore instance scoped to a fixed test UID, obtained from `@firebase/rules-unit-testing`'s `initializeTestEnvironment({projectId: 'chef-pete', firestore: {host: '127.0.0.1', port: 8080}})` → `testEnv.authenticatedContext(TEST_UID).firestore()`, running against the already-started local emulator (same emulator Task 2 tests against; no admin SDK or project credentials needed, since the emulator accepts any project ID).
- Produces (replaces `js/store.js`'s two functions with these, same names/shapes where possible so Task 7's component callers barely change — every function takes the `db` as its first argument so a caller can inject a fake, defaulting to the real one for production call sites):
  - `getChecked(db, recipeId: string) -> Promise<Set<string>>` (was synchronous over localStorage; now async over Firestore — every caller in Task 6/7 must `await` it)
  - `setChecked(db, recipeId: string, rowId: string, checked: boolean) -> Promise<void>`
  - `getNotes(db, recipeId: string) -> Promise<{text, date}[]>` (newest first)
  - `addNote(db, recipeId: string, text: string) -> Promise<void>` (date stamped `new Date().toISOString()` at call time)
  - `getCookLog(db, recipeId: string) -> Promise<{date, people}[]>`
  - `logCookedToday(db, recipeId: string, people: number) -> Promise<void>`

All six functions read through Firestore's local cache first in production (so Review Focus #1/#2 hold without any manual offline-handling code in this file — `persistentLocalCache` from Task 1 does this at the SDK level); writes use `setDoc`/`addDoc` normally, which Firestore itself queues when offline and flushes on reconnect. Testing against the real emulator (rather than a hand-rolled fake) proves `sync-store.js`'s query shapes, sort order, and path scoping against Firestore's actual semantics, and incidentally re-exercises Task 2's rules for the `TEST_UID` they're scoped to — though Task 2's dedicated rules tests remain the authoritative check for cross-UID denial. It still **cannot** prove Firestore's actual offline-queue-and-flush behavior on a real network transition; that stays a manual/Firebase-console thing per Task 8's acceptance steps. Call `testEnv.cleanup()` after the suite and clear Firestore data between tests with `testEnv.clearFirestore()` so one test's writes don't leak into the next.

- [ ] **Step 1: Write failing tests** in `test/sync-store.test.js` against the emulator-backed `db` described above: `setChecked` then `getChecked` round-trips for one recipe; two different recipe IDs don't leak into each other; `addNote` then `getNotes` returns newest-first; `logCookedToday` appends rather than overwrites (two calls on the same day produce two cook-log entries, matching "made it" being a log, not a flag).
- [ ] **Step 2: Run** (with the emulator already running — either started separately beforehand, or by wrapping the run as `firebase emulators:exec --only firestore "node --test test/sync-store.test.js"`) **and verify fail** (module doesn't exist yet).
- [ ] **Step 3: Implement `js/sync-store.js`.**
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Delete `js/store.js` and `test/store.test.js`**; grep the repo for any remaining import of `js/store.js` and fix it (there should be none left after Task 7, but Task 3 runs before Task 7 in this plan's order — if Task 7 hasn't landed yet, `js/recipe.js` still imports the old `setChecked` from `js/store.js` synchronously; leave `js/recipe.js`'s import pointed at `js/sync-store.js` with `await` and the real `db` added now, as a minimal compile-fix, and let Task 7 do the fuller component extraction around it).
- [ ] **Step 6: Commit.**

---

### Task 4: Sign-in UI (email link)

**Files:**
- Create: `js/auth.js`, `test/auth.test.js`
- Modify: `index.html`, `recipe.html` (a small sign-in/sign-out header control), `js/app.js`, `js/recipe.js`

**Interfaces:**
- Consumes: an Auth-like object — in production, `getFirebaseAuth()` (Task 1); in tests, a real `Auth` instance from `@firebase/auth`, initialized against a throwaway `initializeApp({projectId: 'chef-pete', apiKey: 'fake-api-key'})` and pointed at the local Auth emulator with `connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true})` — no fake object; the real SDK talking to the real (local) emulator.
- Produces: `requestSignInLink(auth, email: string) -> Promise<void>` (calls `sendSignInLinkToEmail`, stores the email in `localStorage` under a fixed key so the same browser can complete the flow without re-typing it — this is the one remaining localStorage use in the app, unrelated to the retired checklist store), `completeSignInIfLinkPresent(auth, locationHref: string) -> Promise<User | null>` (checks `isSignInWithEmailLink`, completes it if so), `onAuthStateChange(auth, callback: (user: User | null) => void) -> unsubscribe function`.

The Auth emulator never sends real email — it logs the generated sign-in link instead, retrievable via `GET http://127.0.0.1:9099/emulator/v1/projects/chef-pete/oobCodes`, which returns the pending codes including the real `oobLink`. Tests use that endpoint to get a genuine sign-in link and drive `completeSignInIfLinkPresent` with it end-to-end, rather than stubbing `signInWithEmailLink`.

- [ ] **Step 1: Write failing tests** against the real Auth emulator: `requestSignInLink` calls real `sendSignInLinkToEmail` with the right `actionCodeSettings.url` (must point back at `recipe.html`-or-`index.html` on the real deployed origin `https://pfarrow75.github.io/chef-pete/`, not `localhost`) for a given email, then fetch `/emulator/v1/projects/chef-pete/oobCodes` and assert a matching entry exists for that email with a `url` built from the configured `actionCodeSettings.url`; `completeSignInIfLinkPresent` returns `null` for a plain URL with no sign-in-link params, and — given the real `oobLink` fetched from the emulator for a fresh `requestSignInLink` call — completes sign-in and resolves to a non-null `User` whose `email` matches; `onAuthStateChange` fires once immediately with the current (signed-out) state and again once that sign-in resolves.
- [ ] **Step 2: Run** (emulator running, e.g. `firebase emulators:exec --only auth "node --test test/auth.test.js"`) **and verify fail.**
- [ ] **Step 3: Implement `js/auth.js`.**
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Wire a minimal sign-in control into both pages**: an email `<input>` + "Email me a sign-in link" button when signed out; "Signed in as <email> · Sign out" when signed in. On page load, call `completeSignInIfLinkPresent(location.href)` before anything else reads from `sync-store.js` (Review Focus #1 — reading Firestore before auth resolves would read as an anonymous/denied request under Task 2's rules). Manual verify (flagged, needs Peter's browser + a real inbox, since this step is against the live project, not the emulator): request a link, receive the email, tap it, land back in the app signed in.
- [ ] **Step 6: Commit.**

---

### Task 5: Notes and "made it" log UI

**Files:**
- Modify: `recipe.html`, `js/recipe.js`
- Create: `test/recipe.test.js` additions (existing file, new test cases)

**Interfaces:**
- Consumes: `getNotes`/`addNote`/`getCookLog`/`logCookedToday` (Task 3).

- [ ] **Step 1: Write failing tests** (jsdom, same pattern as Session 1's `recipe.test.js`, with `js/sync-store.js`'s Firestore calls swapped for an injected fake — `initRecipePage` already takes injected `fetchImpl`; extend it to also take an injected `syncStore` object defaulting to the real module, so tests pass a fake with in-memory `getNotes`/`addNote`/etc.): adding a note appends it to the rendered list, newest first; clicking "I made this" adds a cook-log entry and the button shows a brief confirmation; notes/cook-log render nothing (not an error) when their fetch is empty.
- [ ] **Step 2: Run, verify fail.**
- [ ] **Step 3: Implement** the notes list + form and the "made it" button in `recipe.html`/`js/recipe.js`.
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Commit.**

---

### Task 6: Migrate checklist rendering to the async `sync-store`

**Files:**
- Modify: `js/recipe.js`, `js/recipe-view.js`, `test/recipe-view.test.js`, `test/recipe.test.js`

**Interfaces:**
- `groupBySection`/`flattenCombined` (Session 1's Task 6 functions, in `js/recipe-view.js`) become `async`, taking `db` as an added parameter and `await`-ing `getChecked(db, recipeId)` instead of calling the old synchronous `getChecked(recipeId)`.

- [ ] **Step 1: Update the existing Session 1 tests** for `groupBySection`/`flattenCombined` to `await` the now-async calls (same assertions, no behavior change — this is the mechanical half of Review Focus #4).
- [ ] **Step 2: Run, verify they fail** against the still-synchronous Session 1 implementation (calling an async function without `await` returns a Promise, which fails the existing `.rows`-shaped assertions).
- [ ] **Step 3: Make `groupBySection`/`flattenCombined` async**, `await`-ing `sync-store.js`'s `getChecked`.
- [ ] **Step 4: Run, verify pass**, and run the full suite — every other Session 1 test must still read green with no assertion changes (Review Focus #4).
- [ ] **Step 5: Commit.**

---

### Task 7: Components refactor (the "final cleanup" pass)

**Files:**
- Create: `js/components/card.js`, `js/components/ingredient-row.js`, `js/components/servings-picker.js`, `js/components/notes.js`, `js/recipe-data.js`, their test files
- Modify: `js/app.js`, `js/recipe.js` (both shrink substantially, becoming composition of components rather than inline DOM-building)

**Interfaces:**
- `renderRecipeCard(doc, recipe) -> HTMLElement` (pulled out of `app.js`'s `renderCards`)
- `renderIngredientRow(doc, row, onToggle: (checked: boolean) => void) -> HTMLElement` (pulled out of `recipe.js`'s `renderIngredients`)
- `renderServingsPicker(doc, presets: number[], current: number, onPick: (n: number) => void) -> HTMLElement`
- `renderNoteList(doc, notes) -> HTMLElement`, `renderNoteForm(doc, onSubmit: (text: string) => void) -> HTMLElement`
- `getRecipeIndex(fetchImpl) -> Promise<RecipeIndexEntry[]>`, `getRecipe(fetchImpl, id: string) -> Promise<Recipe>` — **the storage-agnostic seam**: every other module (components, `app.js`, `recipe.js`) calls these instead of `fetch('recipes/...')` directly. Today they're a thin wrapper over `fetch`; if recipe storage ever moves off one-file-per-recipe, only this module changes.

- [ ] **Step 1: Write failing tests** for each new component in isolation (jsdom, no network): `renderRecipeCard` produces an `<a class="card">` with the right href/title/tag text for a given recipe object; `renderIngredientRow` produces a checkbox whose `change` event calls `onToggle` with the new checked state, without needing a parent list; `renderServingsPicker` marks exactly the `current` preset as pressed and calls `onPick` on click; `renderNoteList`/`renderNoteForm` render/submit correctly standalone. `getRecipeIndex`/`getRecipe` wrap a given `fetchImpl` and return parsed JSON (tests already covered indirectly by Session 1's `app.test.js`/`recipe.test.js` — add direct unit tests here too, now that it's its own module).
- [ ] **Step 2: Run, verify fail** (modules don't exist).
- [ ] **Step 3: Implement each component** by extracting the equivalent inline code already working in `app.js`/`recipe.js` — this step is refactoring, not new behavior, so lean on Review Focus #4: no assertion in any pre-existing test should need to change.
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Rewire `app.js` and `recipe.js`** to import and call these components/`recipe-data.js` instead of their old inline code; delete the now-dead inline render functions. Run the **full** suite (Session 1 + Session 2, everything) — green with zero assertion changes is the pass condition for this step specifically (Review Focus #4).
- [ ] **Step 6: Bump `sw.js`'s `VERSION`** (new/changed shell files).
- [ ] **Step 7: Commit.**

---

### Task 8: Deploy and end-to-end acceptance

**Files:** none (verification only)

- [ ] **Step 1: Push `main`; confirm GitHub Pages redeployed** (curl every new/changed file path, same pattern as Session 1's Task 9).
- [ ] **Step 2: Manual verify on Peter's iPhone** (flagged, needs his device + a real inbox): sign in via emailed link; check an ingredient, add a note, tap "I made this"; force-quit and reopen — state is still there; Airplane Mode — the app still opens and the last-synced state is still visible (Review Focus #5); toggle a checkbox while in Airplane Mode, then reconnect — confirm it reaches Firestore (visible in the Firebase console's Firestore data tab) without having to be re-toggled.
