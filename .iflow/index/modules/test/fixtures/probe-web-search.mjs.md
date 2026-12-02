## Responsibility
End-to-end probe of the web-search refactor: forces a web_search tool call with `IFLOW_WS_ENGINES=bing` and verifies the scraping path replaces the iFlow-platform-key endpoint.

## Coupled files
`test/fixtures/probe-usage-report.mjs`

## Contract
Entry from `IFLOW_CLI_ENTRY` (fallback absolute path), cwd from `process.cwd()`. Spawns CLI with `--experimental-acp --stream`; collects `session/update` notifications. 240s hard timeout.

## Invariants
Turn text must carry the loader returnDisplay marker "Searched web: ... (N results)" and must not carry upstream auth-rejection text (`Search capability`/`90402`).
