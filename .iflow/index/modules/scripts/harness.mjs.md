## Responsibility
CLI harness that drives `AcpClient` against an openai-compatible provider for record and probe runs.

## Coupled files
Imports `dist/src/acp/client.js`, `dist/src/acp/cli-locator.js`, `dist/src/panel/wire-log.js`.

## Contract
Flags `--record`, `--probe`, `--prompt`, `--credentials`. Credentials are normalized and secrets masked.

## Invariants
Only the `openai-compatible` provider is supported. Secrets are redacted from logged wire text.
