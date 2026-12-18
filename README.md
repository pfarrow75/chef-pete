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
