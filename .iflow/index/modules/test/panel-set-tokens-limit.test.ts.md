## Responsibility
锁住模型热切换成功后再串行推送 `session/set_tokens_limit`，并保证 set_model 与 set_tokens_limit 之间不并发发 prompt。

## Coupled files
`src/panel/panel.ts`、`src/acp/cli-tokens-limit.js`、`src/acp/models-query.js`、`test/vscode-stub.js`

## Contract
用 `IFLOW_HOME` 指向临时目录保持 hermetic；窗口口径与 spawnEnv 共用同一 resolver。

## Invariants
完全无依据时不推窗口；刻意不用 `vi.mock`，避免 `--no-isolate` 下跨文件泄漏。