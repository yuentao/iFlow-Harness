## Responsibility
Regression locks for the telemetry-strip MOD loader: anchor uniqueness, patch round-trip and kill-switch semantics.

## Coupled files
`vendor/iflow-fork/bundle/telemetry-strip-loader.cjs`, `vendor/iflow-fork/bundle/iflow.js`, `scripts/vendor-cli.mjs`

## Contract
Loads the loader via `createRequire`; each `PATCHES` anchor must occur exactly once in the un-patched bundle with sentinel absent.

## Invariants
Six telemetry sinks are guarded. `IFLOW_TELEMETRY_STRIP=0|false` turns the guard off.