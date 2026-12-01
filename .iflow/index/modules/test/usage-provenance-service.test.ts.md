## Responsibility
Direct unit tests for UsageProvenanceService using fake read-only dependencies, no ChatPanel/VSCode/disk.
## Coupled files
Imports src/panel/usage-provenance-service.js, shared/model-metadata.js, src/acp/cli-tokens-limit.js.
## Contract
Asserts shared AI stamp map, explicit settings-cache invalidation, read-only deps, metadata resolution.
## Invariants
Service never writes settings; cache invalidated by config-change path, not elapsed time.