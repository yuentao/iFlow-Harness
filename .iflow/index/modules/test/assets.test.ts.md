## Responsibility
Integration tests for `AssetsService` scanning, reading, saving and deleting command/agent/skill assets per CLI loader rules.

## Coupled files
- `src/assets/service.ts`
- `shared/messages.ts`

## Contract
Builds service with temp home/cwd, collects posted `HostToWebview` messages. Asserts `assetsState`, `assetContent`, `assetSaved`, `assetDeleted` payloads.

## Invariants
Commands scan recursively; agents top-level; skills use `<dir>/SKILL.md`. No cwd → no project scope. Paths outside roots are refused.