## Responsibility
Cross-module tests for fence parsing, fact normalization, URL normalization, redaction, JSON extraction, error classification, and memory service flows.

## Coupled files
`shared/memory-format.ts`, `shared/memory-curate.ts`, `shared/url.ts`, `shared/provider-presets.ts`, `shared/redact.ts`, `shared/export.ts`, `shared/json-extract.ts`, `shared/error-advice.ts`, `src/memory/extract.ts`, `src/memory/files.ts`, `src/memory/backup.ts`, `src/memory/service.ts`, `src/acp/models-query.ts`, `src/acp/complete.ts`, `src/acp/auth.ts`, `src/acp/jsonrpc.ts`, `src/panel/wire-log.ts`, `shared/messages.ts`.

## Contract
Verifies 3+ backtick/tilde fence handling, `appendArchivedSection`, `normalizeFact` consistency, `createBackup` failure seam (via `vi.mock`), memory service add/retire flows, overflow/rate-limit classification, and redaction equivalence.

## Invariants
`ctrl.failBackup` test seam forces `createBackup` to report failure. Temp dirs cleaned up in `afterEach`. Fenced lines inside memory files are never parsed as facts.