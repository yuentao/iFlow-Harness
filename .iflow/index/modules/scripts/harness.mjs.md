## Responsibility
M0 harness driving the real iFlow CLI over ACP: initialize, authenticate, new session, prompt, and optional wire recording.

## Coupled files
`src/acp/client.ts`
`src/acp/cli-locator.ts`
`src/panel/wire-log.ts`
`test/fixtures`

## Contract
Flags `--record`, `--probe`, `--prompt`, `--credentials`. Env vars `IFLOW_HARNESS_PROVIDER`, `IFLOW_HARNESS_BASE_URL`, `IFLOW_HARNESS_API_KEY`, `IFLOW_HARNESS_MODEL`, `IFLOW_CLI_ENTRY`. Credentials JSON accepts `model` with `modelName` alias.

## Invariants
Supported provider is `openai-compatible` only. Tool calls are denied, so the workspace is not modified. Secrets are masked and redacted from wire text and error messages.