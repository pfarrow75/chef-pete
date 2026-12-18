# Chef Pete

An offline-first recipe app for one person, installed to the iPhone home screen.

See `docs/superpowers/plans/` for the build plan.

## Development

```
npm install   # dev-only: jsdom + the Firebase Emulator Suite + rules-unit-testing
npm test      # starts the Firestore/Auth emulators, runs node --test, shuts them down
```

The test suite exercises real Firestore security rules and real Firestore/Auth
emulator behavior (not hand-written fakes), so `npm test` needs a JVM on
`PATH` — the Firebase Emulator Suite is a Java program. If `java -version`
fails, install a JRE (no root needed — a portable build like Eclipse
Temurin's `.tar.gz` works: extract it anywhere and add its `bin/` to `PATH`).

## Shipping a fix to an already-installed phone

`sw.js` caches the shell (every html/css/js/font file) under a cache name
that includes a version string (`VERSION` near the top of `sw.js`). **Bump
`VERSION` in the same commit as any change to a shell file** — otherwise an
already-installed phone's service worker sees a byte-identical file list,
never re-installs, and keeps serving the old files indefinitely.

Recipe files (`recipes/*.json`) don't need a version bump — they're served
network-first, so an online phone always picks up a recipe edit immediately,
falling back to the last-cached copy offline.

## Deployment

**Status: GitHub Pages is temporarily serving `main` directly again (legacy
branch deploy) — see below.** `js/firebase-config.js` is committed with
`apiKey: '__FIREBASE_API_KEY__'` as a placeholder, not a real key, so the
live site's Firebase features (sign-in, sync) won't work until a deploy
pipeline is in place to substitute it. Concretely: **the live site right
now is Session 1 minus checklist persistence** — recipes browse, scale,
and work offline exactly as before, but checkboxes, notes, and the cook
log do not persist at all (there is no account to persist them to).
Session 2's code has also never been exercised in any real browser —
only against the local emulators and jsdom.

The intended setup: a `.github/workflows/deploy.yml` GitHub Actions
workflow deploys to Pages on every push to `main`, substituting the real
value from the `FIREBASE_API_KEY` repository secret (already set) into
`js/firebase-config.js` at build time — so the key is never committed to
this repo (GitHub Pages serves exactly what's committed, so a deploy
pipeline, not a gitignored local file, is what keeps it out of tracked
source while the live site still works). That workflow file isn't pushed
yet: the `gh` CLI's cached token lacks the `workflow` OAuth scope needed
to push files under `.github/workflows/`. To finish this: run
`gh auth refresh -h github.com -s workflow`, then add the workflow file
(saved at the time of writing — ask Claude, or recreate it per this
description) and push it; GitHub Pages will need its source switched from
"Deploy from a branch" to "GitHub Actions" in Settings → Pages.

Firebase's own security model doesn't depend on this key being secret
(Firestore access is enforced by the security rules in `firestore.rules`,
not by hiding the key), but keeping it out of the repo avoids a quiet key
swap surprising anyone who clones the repo, and closes off casual scraping
of the key for use against other Google Cloud APIs on this project.
