# Chef Pete

An offline-first recipe app for one person, installed to the iPhone home screen.

See `docs/superpowers/plans/` for the build plan.

## Development

```
npm install   # dev-only: jsdom, for testing the DOM-wiring code
npm test      # node --test, must be run from the repo root
```

## Shipping a fix to an already-installed phone

`sw.js` caches the shell (every html/css/js/font file) under a cache name
that includes a version string (`VERSION` near the top of `sw.js`). **Bump
`VERSION` in the same commit as any change to a shell file** — otherwise an
already-installed phone's service worker sees a byte-identical file list,
never re-installs, and keeps serving the old files indefinitely.

Recipe files (`recipes/*.json`) don't need a version bump — they're served
network-first, so an online phone always picks up a recipe edit immediately,
falling back to the last-cached copy offline.
