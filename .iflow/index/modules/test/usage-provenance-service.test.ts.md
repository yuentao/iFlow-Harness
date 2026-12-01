## Responsibility
Unit tests for UsageProvenanceService with fake read-only panel dependencies.

## Coupled files
src/panel/usage-provenance-service.ts, shared/model-metadata.ts, src/acp/cli-tokens-limit.ts

## Contract
Harness counts setting/kernel/model reads; resolves usage context; checks AI metadata stamp map and cache invalidation.

## Invariants
Deps expose no write surface; settings cache invalidates explicitly; service avoids ChatPanel, VSCode, and disk.