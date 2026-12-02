## Responsibility
Tests `normalizeAllowlist` and `buildChildSessionSettings` from shared tool policy.

## Coupled files
Depends on `shared/super-tool-policy.js` and uses `vitest`.

## Contract
Checks default no settings, tool allowlist into `allowed_tools`, and MCP allowlist intersection.

## Invariants
Never writes `disallowed_tools`; empty allowlists stay empty.