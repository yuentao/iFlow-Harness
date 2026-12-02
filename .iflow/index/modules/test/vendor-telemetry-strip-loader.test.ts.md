# test/vendor-telemetry-strip-loader.test.ts

## Responsibility
Regression locks for the telemetry-strip MOD loader that scripts/vendor-cli.mjs injects into the vendored bundle.

## Coupled files
Requires `vendor/iflow-fork/bundle/telemetry-strip-loader.cjs`; reads `vendor/iflow-fork/bundle/iflow.js` through node:fs.

## Contract
Pins PATCHES: anchors unique, snapshot un-patched, round-trip yields one sentinel each; guards six telemetry sinks.

## Invariants
Kill switch `IFLOW_TELEMETRY_STRIP=0|false` turns the guard off.