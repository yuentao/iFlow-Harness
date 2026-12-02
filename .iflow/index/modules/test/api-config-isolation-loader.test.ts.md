## Responsibility
Tests the vendored `api-config-isolation-loader.cjs` hook that reconciles saved API settings with the on-disk `apiProfiles` catalogue.

## Coupled files
`vendor/iflow-fork/bundle/api-config-isolation-loader.cjs`

## Contract
Loads the loader via `createRequire`. Uses a temporary home with `.iflow/settings.json`, sets `USERPROFILE`/`HOME`/`IFLOW_HARNESS` and clears `IFLOW_API_ISOLATION`. Asserts on `intercept(payload)` and `STRIP_KEYS`.

## Invariants
Environment is restored in `afterEach` and the temp home removed. Loader mirrors the CLI's hard-coded `homedir()` resolution. Torn JSON input is covered.