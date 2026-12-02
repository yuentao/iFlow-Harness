# test/vendor-oauth-strip-loader.test.ts

## Responsibility
Regression locks for the OAuth-strip MOD loader that scripts/vendor-cli.mjs injects into the vendored bundle.

## Coupled files
Requires `vendor/iflow-fork/bundle/oauth-strip-loader.cjs`; reads `vendor/iflow-fork/bundle/iflow.js` through node:fs.

## Contract
Pins the PATCHES table: anchors unique, sentinels absent on disk, round-trip yields one sentinel per patch.

## Invariants
Kill switch `IFLOW_OAUTH_STRIP=0|false` restores upstream semantics for every exported decision function.