# Session 1: Offline Recipe App — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the Chef Pete repo as an installable, offline-capable PWA that lists, searches, scales, and lets you check off ingredients for the 14 existing recipes — fully usable on the phone with the GitHub Pages deploy live, even with no signal.

**Architecture:** A static site (no bundler, no framework) served from GitHub Pages. Recipe content is one JSON file per recipe plus a lightweight index, loaded by plain `<script type="module">` code. A service worker caches the app shell and every recipe file on first online visit so the app works with no network afterward. Scaling/rounding and view logic live in small pure JS modules so they can be unit-tested with Node's built-in test runner, separate from the thin DOM-wiring code.

**Tech Stack:** Plain HTML/CSS/JS (ES modules), a hand-written service worker, `node --test` + `jsdom` as dev-only test tooling (never shipped to the browser), GitHub + GitHub Pages.

**Spec:** "Chef Pete app plan" doc — https://claude.ai/artifact/69Qdg1rRpDswhTNUdcu8bs (Features, Data model, Build phases, "Decisions" table), plus the 14 existing recipe artifacts in Peter's claude.ai project (fetched and inspected in this session — their embedded `recipe-data` JSON is the source of truth for Task 8, superseding any schema guessed before they were seen).

## Global Constraints

- $0/month running cost: GitHub Pages + no paid services of any kind in this session.
- Repo is new (none exists yet) and **public**, so Pages hosting stays free.
- No bundler/transpiler for shipped code — plain ES modules served as-is. `npm`/Node devDependencies are allowed for tests only and must not be required to run the app in a browser.
- Acceptance target is iOS Safari in standalone (home-screen) mode; a desktop browser is fine for day-to-day dev checks.
- Fonts (Archivo, Inter) must be **self-hosted** under `/fonts` and cached by the service worker — loading them from a CDN would break first-run offline caching and defeats the "no signal" requirement.
- Recipe edits (now and after launch) are pushed straight to `main` — no PR/review step.
- Rounding rule values are exactly the 7 already in use across the real recipes: `"frac" | "whole" | "half" | "quarter" | "oz" | "fixed" | "ref"` (pinned in Task 2/3 below) — no other values are valid in a recipe file.

## Review Focus

1. Scaling rounds a small amount down to zero (e.g., a spice scaled for fewer servings under `"whole"` or `"quarter"`) — must never render "0 tsp"; floors to the smallest non-zero step instead. *(Task 3)*
2. An empty search query, or a tag with no matches — list page must show everything (empty query) or an explicit "no recipes match" state, never a blank unexplained page. *(Task 5)*
3. Toggling a recipe's ingredient view between "by section" and "shopping list" must not lose checked state for ingredients present in both views. *(Task 6)*
4. A first-ever visit with no network, before the service worker has installed anything — the app cannot work offline yet; it must show a clear "connect once to finish installing" message, not a blank screen. *(Task 7)*
5. A recipe JSON file with a `roundingRule` outside the pinned 7 values, or an ingredient's `section` with no matching `sections[].name` (a hand-edit mistake Claude could make later) — the schema validator must catch this at test time, not render "undefined" in the UI. *(Task 2)*

---

## File Structure

```
/index.html              recipe list page
/recipe.html              recipe detail page (loaded as recipe.html?id=<id>)
/css/base.css            reset, layout, light/dark mode variables, @font-face, hero/accent theming
/fonts/                  self-hosted Archivo + Inter font files
/js/schema.js            validateRecipe(recipe) -> {valid, errors}
/js/scale.js             scaleAmount(), formatAmount()
/js/store.js             getChecked(), setChecked() — localStorage wrapper
/js/list.js              filterRecipes(), uniqueTags()
/js/recipe-view.js       groupBySection(), flattenCombined(), renderSteps()
/js/app.js               DOM wiring for index.html (consumes list.js)
/js/recipe.js            DOM wiring for recipe.html (consumes recipe-view.js, store.js)
/sw.js                   service worker: install/activate/fetch caching
/manifest.webmanifest    PWA manifest
/icons/icon-192.png      app icon
/icons/icon-512.png      app icon
/recipes/index.json      [{id, title, tags, heroColor, baseServings}, ...]
/recipes/<id>.json       one file per recipe (14 total)
/test/schema.test.js
/test/scale.test.js
/test/store.test.js
/test/list.test.js
/test/recipe-view.test.js
/package.json            devDependencies only: jsdom (for store/recipe-view DOM-adjacent tests, if needed)
```

---

### Task 1: Repo, Pages, and installable PWA shell

**Files:**
- Create: `index.html`, `recipe.html` (minimal placeholder markup), `css/base.css`, `manifest.webmanifest`, `sw.js`, `icons/icon-192.png`, `icons/icon-512.png`, `README.md`

**Interfaces:**
- Produces: a deployed GitHub Pages site at `https://<you>.github.io/chef-pete/` that installs to an iPhone home screen and opens in standalone mode.

- [ ] **Step 1: Create the public GitHub repo** (e.g. `chef-pete`), initialize this directory as its git repo, first commit.
- [ ] **Step 2: Write `manifest.webmanifest`** — `name: "Chef Pete"`, `short_name: "Chef Pete"`, `display: "standalone"`, `start_url`, `icons` pointing at the two PNGs above, a `theme_color`/`background_color` (any sensible neutral value; the real hero palette arrives with the ported CSS in Task 8).
- [ ] **Step 3: Create placeholder icons** — flat-color 192×192 and 512×512 PNGs with "CP" initials (any quick export tool). Verify: `file icons/icon-192.png` reports PNG, 192×192.
- [ ] **Step 4: Write minimal `index.html` and `recipe.html`** — each links `manifest.webmanifest`, registers `sw.js`, and renders a static placeholder heading so the shell is installable before any recipe logic exists.
- [ ] **Step 5: Write a minimal `sw.js`** — caches just the shell files listed above on `install`; served cache-first on `fetch`. (Full caching strategy, including recipe JSON, is Task 7 — this step only proves the install/cache/offline mechanics work.)
- [ ] **Step 6: Enable GitHub Pages** on `main` (root), push, confirm the site loads at its `github.io` URL.
- [ ] **Step 7: Manual verify** — on the iPhone, visit the URL in Safari, "Add to Home Screen," open from the home screen (confirm standalone, no browser chrome), turn on Airplane Mode, relaunch from the home screen icon — shell still loads.
- [ ] **Step 8: Commit.**

---

### Task 2: Recipe schema + validator

**Files:**
- Create: `js/schema.js`, `test/schema.test.js`

**Interfaces:**
- Produces: `validateRecipe(recipe: object) -> { valid: boolean, errors: string[] }`, used by Task 8's port step and by every recipe test fixture in this plan.

Recipe shape pinned by this task — this mirrors the `recipe-data` JSON already embedded in the 14 real recipe pages, so porting them in Task 8 is a near-direct carry-over, not a redesign:
```
{
  id: string,
  title: string,
  heroColor: string,        // "#rrggbb"
  accentColor: string,      // "#rrggbb"
  tags: string[],
  baseServings: number,     // the recipe's originally-written serving count
  startServings: number,    // default preset shown on open (usually baseServings, else the nearest preset)
  presets: number[],        // always [2, 3, 4, 6] for every recipe in this app
  optionalSections: string[],   // section names rendered as optional (no include/exclude toggle in v1 — just a visual label)
  buyingHints: { [ingredientName: string]: { unit: string, perUnit: number, itemName: string } },
                             // e.g. "lime juice": {unit:"tbsp", perUnit:2, itemName:"lime"} — carried through, unused until Session 3
  warnings: [ { minServings: number, maxServings: number|null, message: string } ],
                             // shown when servings is between min and max inclusive, or >= min when max is null
  sections: [ { name: string, ingredients: IngredientRow[] } ],
  steps: string[]            // raw HTML strings; may contain inline placeholders (see below)
}
IngredientRow = { amount: number, unit: string, name: string,
                   roundingRule: "frac" | "whole" | "half" | "quarter" | "oz" | "fixed" | "ref",
                   section: string,            // must match a sections[].name
                   shoppingKey: string | null } // merge key for the combined/"shopping list" view; null = never merged
```
Step placeholder syntax (resolved by Task 6's `renderSteps`): `<span data-s="AMOUNT|UNIT|ROUNDINGRULE"></span>` — all three fields always present, `UNIT` may be `""` for count items (e.g. `"1|tbsp|frac"`, `"60||whole"`). `<span data-n></span>` (meal-prep container count) is **not supported in v1** — meal prep is an explicitly later feature; Task 8 drops any sentence that depends on it reading a computed number, keeping the rest of that bullet's text.

- [ ] **Step 1: Write failing tests** in `test/schema.test.js`: a valid fixture recipe passes; missing `title` fails with an error mentioning `title`; a `roundingRule` outside the 7 allowed values fails (Review Focus #5); an ingredient's `section` with no matching `sections[].name` fails; a `warnings` entry with `maxServings` less than `minServings` fails.
- [ ] **Step 2: Run tests, verify they fail** — `node --test test/schema.test.js` — FAIL with "validateRecipe is not defined."
- [ ] **Step 3: Implement `validateRecipe(recipe)` in `js/schema.js`** per the shape above, collecting every error found (not just the first) into the returned `errors` array.
- [ ] **Step 4: Run tests, verify pass** — `node --test test/schema.test.js` — PASS.
- [ ] **Step 5: Commit.**

---

### Task 3: Scaling and rounding

**Files:**
- Create: `js/scale.js`, `test/scale.test.js`

**Interfaces:**
- Consumes: `IngredientRow.roundingRule` values from Task 2.
- Produces: `scaleAmount(amount: number, baseServings: number, targetServings: number, roundingRule: string) -> number` and `formatAmount(value: number, unit: string) -> string`, consumed by Task 6.

Rules to pin (raw = `amount * (targetServings / baseServings)`):
- `"frac"` → round to the nearest 1/8 (0.125) — used for volumes (cups/tbsp/tsp) that read naturally as cooking fractions.
- `"whole"` → round to the nearest 1 — discrete items (eggs, cloves, cans, sprigs).
- `"half"` → round to the nearest 0.5 — countable produce (onions, heads of broccoli).
- `"quarter"` → round to the nearest 0.25 — pound amounts of meat.
- `"oz"` → round to the nearest 0.5.
- `"fixed"` → **never scales**; return `amount` unchanged regardless of `targetServings` (used for "to taste", "pinch", single aromatics like one bay leaf).
- `"ref"` → **never scales**; return `amount` unchanged (used for a quantity that's actually a reference to a prior step's output, e.g. "1 cup of the braising liquid from above" — not independently meaningful to scale).
- **Floor rule (Review Focus #1):** for `"frac"`, `"whole"`, `"half"`, `"quarter"`, `"oz"` only — if rounding produces `0` while `raw > 0`, return the smallest non-zero step for that rule instead (`0.125` / `1` / `0.5` / `0.25` / `0.5` respectively). `"fixed"`/`"ref"` have no floor case since they never scale.
- `formatAmount`: for a value that is a multiple of 1/8, render as a mixed number using `⅛ ¼ ⅜ ½ ⅝ ¾ ⅞` glyphs (e.g. `1.25` → `"1¼"`, `0.375` → `"⅜"`); otherwise render the decimal to 2 places. Unit is appended with a space (e.g. `"1¼ cups"`); an empty unit appends nothing extra (e.g. `"3"` for 3 eggs).

- [ ] **Step 1: Write failing tests** — `"frac"` scale-up (2 tbsp, base 4 → target 8 = 4 tbsp); `"quarter"` rounding on lb amounts (1.5 lb at base 3 → target 2 rounds to the nearest 0.25); `"fixed"` and `"ref"` return the input amount unchanged at every target; the floor case: `scaleAmount(0.1, 4, 2, "whole")` returns `1`, not `0`; `formatAmount(1.25, "cup")` returns `"1¼ cup"`; `formatAmount(3, "")` returns `"3"`.
- [ ] **Step 2: Run, verify fail.**
- [ ] **Step 3: Implement both functions in `js/scale.js`** per the rules above.
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Commit.**

---

### Task 4: Checklist persistence

**Files:**
- Create: `js/store.js`, `test/store.test.js`

**Interfaces:**
- Produces: `getChecked(recipeId: string) -> Set<string>` (ingredient row ids), `setChecked(recipeId: string, rowId: string, checked: boolean) -> void`, consumed by Task 6. Storage key format: `` `chefpete:checklist:${recipeId}` ``, JSON array of checked row ids. Row id = `` `${sectionIndex}:${ingredientIndexWithinSection}` `` (stable as long as a recipe file's row order doesn't change).

- [ ] **Step 1: Write failing tests** (use a plain in-memory `localStorage` polyfill in test setup, since Node has none built in): setting a row checked, then `getChecked` for that recipe includes it; checking a row in recipe A does not appear in recipe B's `getChecked`; un-checking removes it.
- [ ] **Step 2: Run, verify fail.**
- [ ] **Step 3: Implement `js/store.js`.**
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Commit.**

---

### Task 5: Recipe list logic + page

**Files:**
- Create: `js/list.js`, `test/list.test.js`
- Modify: `index.html`, `js/app.js` (new file for DOM wiring)

**Interfaces:**
- Produces: `filterRecipes(recipes: Recipe[], { query?: string, tag?: string }) -> Recipe[]` (case-insensitive substring match on `title` and `tags`), `uniqueTags(recipes: Recipe[]) -> string[]`.

- [ ] **Step 1: Write failing tests** for `filterRecipes`: empty `query` and no `tag` returns every recipe unchanged (Review Focus #2); a query matching a title substring returns only that recipe; a query matching nothing returns `[]`; a `tag` filter narrows to recipes containing that tag; `uniqueTags` returns a deduplicated, sorted list.
- [ ] **Step 2: Run, verify fail.**
- [ ] **Step 3: Implement `js/list.js`.**
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Wire `index.html` + `js/app.js`**: fetch `recipes/index.json`, render a card per recipe (title, tags, hero color swatch), a search input and tag buttons calling `filterRecipes`/`uniqueTags`, and an explicit "No recipes match" message when the filtered list is empty (Review Focus #2). This step is DOM glue with no automated test — verify manually in a browser: search narrows the list live, clearing the query restores it, a nonsense query shows the empty state.
- [ ] **Step 6: Commit.**

---

### Task 6: Recipe detail logic + page

**Files:**
- Create: `js/recipe-view.js`, `test/recipe-view.test.js`
- Modify: `recipe.html`, `js/recipe.js` (new file for DOM wiring)

**Interfaces:**
- Consumes: `scaleAmount`/`formatAmount` (Task 3), `getChecked`/`setChecked` (Task 4).
- Produces: `groupBySection(recipe: Recipe, servings: number) -> { name: string, rows: ScaledRow[] }[]`, `flattenCombined(recipe: Recipe, servings: number) -> ScaledRow[]` (every row from every section, merged by `shoppingKey` when non-null — summed only when `unit` and `roundingRule` match, otherwise kept separate — sorted alphabetically by `name`; rows with `shoppingKey: null` are never merged), `renderSteps(recipe: Recipe, servings: number) -> string[]` (each step's `data-s` placeholders resolved to `formatAmount(scaleAmount(...))`, `data-n` placeholders and the sentence fragment depending on them dropped). `ScaledRow = IngredientRow & { displayAmount: string, checked: boolean }`.

- [ ] **Step 1: Write failing tests**: `groupBySection` on a 2-section fixture returns rows grouped and scaled correctly for a non-base serving count; `flattenCombined` sums two rows sharing a `shoppingKey` (same unit/roundingRule) into one row, and keeps two `shoppingKey: null` rows separate even with identical names; `renderSteps` resolves a `data-s="2|tbsp|frac"` placeholder to the same string `formatAmount(scaleAmount(2, recipe.baseServings, servings, "frac"), "tbsp")` would produce, and drops a sentence fragment built around a `data-n` placeholder; **Review Focus #3**: a row checked via `setChecked`, then read through both `groupBySection` and `flattenCombined` at different servings counts, reports `checked: true` in both — toggling the view must not desync state, because both read from the same `getChecked` call.
- [ ] **Step 2: Run, verify fail.**
- [ ] **Step 3: Implement `js/recipe-view.js`.**
- [ ] **Step 4: Run, verify pass.**
- [ ] **Step 5: Wire `recipe.html` + `js/recipe.js`**: read `?id=` from the URL, fetch `recipes/<id>.json`, render a servings preset bar (`recipe.presets`, defaulting to `recipe.startServings`), a "By section" / "Shopping list" view toggle, checkboxes bound to `setChecked`, any `warnings` entries that apply at the current servings, and steps. Manual verify: switching servings rescales visible amounts; switching view keeps checks; reloading the page keeps checks (via Task 4's persistence).
- [ ] **Step 6: Commit.**

---

### Task 7: Full offline caching

**Files:**
- Modify: `sw.js` (replace Task 1's minimal version)

**Interfaces:**
- Consumes: the full file list in **File Structure** above (app shell + all `recipes/*.json`).

- [ ] **Step 1: Implement the real caching strategy**: on `install`, cache the app shell (html/css/js/fonts/manifest/icons) plus `recipes/index.json` and every `recipes/<id>.json`; on `fetch`, serve the app shell cache-first, and serve recipe JSON network-first falling back to cache (so a later recipe edit shows up when online, but stays available offline).
- [ ] **Step 2: Manual verify (no automated test — browser-only mechanics)**: fresh install online, then Airplane Mode — list and every recipe detail page load and scale correctly with zero network requests succeeding (check DevTools Network panel shows only failed/cached requests). **Review Focus #4**: clear site data to simulate a true first visit, go to Airplane Mode *before* the first load — confirm the page shows an explicit "connect once to finish installing" message rather than a blank screen.
- [ ] **Step 3: Commit.**

---

### Task 8: Port the 14 existing recipes and the real stylesheet

**No longer blocked** — all 14 recipes and their visual language were fetched and inspected in this session (as published `code/artifact` pages). Notes for the implementer:
- 11 of the 14 (everything except Käsespätzle, Quick skillet carnitas, and Cast-iron chicken and charred corn) already carry a `recipe-data` JSON script tag in almost exactly the Task 2 shape — mechanical translation, not re-authoring.
- The other 3 are an older page template: inline `<style>`, a numeric servings-stepper instead of preset buttons, no section/shopping-list view toggle, and a simpler `var D = {...}` data blob (no `id`/`startServings`/`optionalSections`/`buyingHints`, and 5-element ingredient rows with no `shoppingKey`). Port these into the same Task 2 shape by hand: set `shoppingKey` to a sensible shared name per ingredient (e.g. `"garlic"` for every garlic row), `optionalSections: []`, `buyingHints: {}`, and `startServings` equal to `baseServings`.
- Hero/accent colors come from each page's inline `style="--hero:#…;--acc:#…"` (the 11 newer pages) or from the computed `:root{--hero:…;--acc:…}` block (the 3 older pages).
- `recipe.css`/`recipe.js` are referenced but not directly fetchable from outside the pages' own sandbox; the 3 older pages' full inline `<style>` blocks are effectively that shared stylesheet's content (same `:root` tokens, header/scaler/ingredient-list/method-step rules across all of them) — use those as `css/base.css`'s starting point rather than trying to fetch `recipe.css` itself.

**Files:**
- Create: `recipes/<id>.json` × 14, `recipes/index.json`, `css/base.css` (replacing Task 1's placeholder), `fonts/*` (self-hosted Archivo + Inter files)

**Interfaces:**
- Consumes: `validateRecipe` (Task 2) to check every ported file before committing.

- [ ] **Step 1: Convert each of the 14 recipes** into the Task 2 schema per the notes above — `sections`/`ing` rows carry over near-verbatim for the 11 newer-template recipes; the 3 older ones need the by-hand additions listed above. Steps carry over as HTML strings, with each recipe's existing `data-s='amount|unit'` placeholders normalized to the pinned 3-field `data-s="amount|unit|roundingRule"` form, and any `data-n` (meal-prep count) placeholder sentence dropped per Task 2's note.
- [ ] **Step 2: Run `validateRecipe` over all 14 files** (a tiny throwaway script or a `test/recipes-fixtures.test.js` that globs `recipes/*.json` and asserts `validateRecipe(...).valid` for each) — fix any reported errors.
- [ ] **Step 3: Build `recipes/index.json`** from the 14 files' `id`, `title`, `tags`, `heroColor`, `baseServings`.
- [ ] **Step 4: Write `css/base.css`** from the shared stylesheet content recovered from the 3 inline-style pages — same hero-color-per-recipe and Archivo/Inter treatment, light/dark via `prefers-color-scheme`. Switch the `@font-face` rules to the self-hosted files in `/fonts` instead of the Google Fonts `<link>` every page currently uses (Global Constraints — offline-first requires this).
- [ ] **Step 5: Manual verify** — all 14 recipes render with correct colors/fonts in both light and dark mode, online and (after Task 7's caching) offline.
- [ ] **Step 6: Commit.**

---

### Task 9: Deploy and end-to-end acceptance

**Files:** none (verification only)

- [ ] **Step 1: Push `main`, confirm GitHub Pages redeployed.**
- [ ] **Step 2: On the iPhone**: re-install from the home screen (or confirm the existing install picks up the update next online launch), then run through search → open a recipe → change servings → check off ingredients → switch view → reload → confirm checks persisted → Airplane Mode → confirm it still all works.
- [ ] **Step 3: Schedule the longer durability check** (agreed earlier): leave the app installed and unopened for several days, then confirm it still opens and works fully offline. This can't be verified same-session — note it as an open follow-up, not a blocker for calling Session 1 done.
