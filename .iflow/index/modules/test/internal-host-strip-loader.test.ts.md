## Responsibility
Regression locks for the internal-host-strip MOD loader. Verifies anchors, patch round-trip and hard-coded iFlow host guards.

## Coupled files
- `scripts/vendor-cli.mjs`

## Contract
Imports `loader` via `createRequire`. Asserts `PATCHES` ids/anchors are unique. Exercises `strip`, `allowWebTools`, `filterWebTools`, `scrubDefaultBaseUrl`, `requireBaseUrl` and the `ENV_SWITCH` kill switch.

## Invariants
Committed bundle snapshot stays un-patched. Each patch has one sentinel. Kill switch `IFLOW_INTERNAL_HOST_STRIP=0|false` restores upstream behaviour.