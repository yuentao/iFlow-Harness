## Responsibility
Reproduces the approval-timeout path: mirrors panel `requestPermissionFromUser` by answering `{outcome:cancelled}` after a delay, checking whether the in-flight `session/prompt` ever settles.

## Coupled files
`test/fixtures/repro-internal-prompt.mjs`
`test/vscode-stub.ts`

## Contract
Resolves CLI via `IFLOW_CLI_ENTRY` or `resolveVendoredEntry(repoRoot)`. Env `REPRO_DELAY_MS` (default 8000) and `REPRO_WATCHDOG_MS` (default 120000). Exits 2 when vendored CLI missing.

## Invariants
`promptTimeoutMs: 0` disables the internal prompt timeout. Watchdog reports idle time since last update after the cancelled permission response.
