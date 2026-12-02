## Responsibility
Vitest suite for the vendored `api-config-isolation-loader.cjs`; checks on-disk `apiProfiles` beat stale in-memory data.

## Coupled files
Requires `../vendor/iflow-fork/bundle/api-config-isolation-loader.cjs`; uses a temp fake home with `.iflow/settings.json`.

## Contract
Test-only: `intercept` on save payloads plus `STRIP_KEYS` assertions; `SavePayload` and `Loader` interfaces are local.

## Invariants
Env vars are restored and the temp home removed in `afterEach`; `homedir()` follows `USERPROFILE`/`HOME`.