## Responsibility
Regression locks for the OAuth-strip MOD loader: anchor uniqueness, patch round-trip and kill-switch semantics.

## Coupled files
`vendor/iflow-fork/bundle/oauth-strip-loader.cjs`, `vendor/iflow-fork/bundle/iflow.js`, `scripts/vendor-cli.mjs`

## Contract
Loads the loader via `createRequire`; each `PATCHES` anchor must occur exactly once in the un-patched bundle with sentinel absent.

## Invariants
Applying the table yields one sentinel per patch and removes raw OAuth call sites. `IFLOW_OAUTH_STRIP=0|false` restores upstream semantics.