## Responsibility
Unit-tests `UsageProvenanceService`: metadata stamps, settings cache invalidation, and read-only dependency surface.
## Coupled files
Imports `src/panel/usage-provenance-service`, `shared/model-metadata`, `src/acp/cli-tokens-limit`, and `vitest`.
## Contract
Builds fake deps and asserts `resolveUsageContext`, shared `aiMetadataStamp`, and explicit cache invalidation.
## Invariants
Deps expose only read callbacks; service never writes settings; no ChatPanel, VSCode, or disk.