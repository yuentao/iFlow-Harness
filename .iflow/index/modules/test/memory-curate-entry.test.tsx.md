## Responsibility
Jsdom regression tests for both manual memory-curation entry points in the webview.
## Coupled files
`webview/src/components/Composer`, `webview/src/components/MemoryCard`, `shared/messages`, mocked store/i18n/ui.
## Contract
Asserts `curateMemoryNow` reuse, requestId-correlated `memoryCurated` responses, loading/error UI and command matching.
## Invariants
Stale responses must not finish a newer loading cycle; `/memory-curate` command detection remains strict.