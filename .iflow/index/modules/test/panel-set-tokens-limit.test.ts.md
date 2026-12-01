## Responsibility
回归测试模型热切换成功后串行推送 `session/set_tokens_limit`。
## Coupled files
使用 `src/panel/panel.ts`、`src/acp/models-query.js` 与 `src/acp/cli-tokens-limit.js` 的导出。
## Contract
断言 `set_model` 后把该模型有效窗口推给 CLI，且 `set_model` 与 `set_tokens_limit` 间不并发发 prompt。
## Invariants
窗口口径与 spawnEnv 一致；无依据不推；测试用 IFLOW_HOME 指向临时目录，不依赖开发机配置。