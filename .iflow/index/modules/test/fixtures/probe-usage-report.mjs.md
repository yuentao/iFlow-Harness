## Responsibility
End-to-end probe of the acp-usage-report refactor against the vendored CLI bundle: verifies `usage.lastRequestInputTokens` is reported and suppressed by `IFLOW_USAGE_REPORT=0`.

## Coupled files
`test/fixtures/probe-restore-concurrency.mjs`
`test/fixtures/probe-web-search.mjs`

## Contract
Hardcoded `ENTRY` bundle path and `CWD`. Spawns the CLI with `--experimental-acp --stream`, sends `session/new` and `session/prompt` ("Reply with exactly: ok"). Requires credentials in `~/.iflow/settings.json`.

## Invariants
Default env must yield a numeric `lastRequestInputTokens` greater than 0; `IFLOW_USAGE_REPORT=0` must omit the field (upstream byte-identical).
