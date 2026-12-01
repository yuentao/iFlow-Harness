## Responsibility
回归测试：模型热切换成功后串行推送 session/set_tokens_limit。
## Coupled files
src/acp/models-query.js, src/acp/cli-tokens-limit.js, src/panel/panel.js, test/vscode-stub.js
## Contract
覆盖 setModel、pushSnapshot、readCliSettings、resolveCliTokensLimit；断言 set_model 与 set_tokens_limit 不并发 prompt。
## Invariants
窗口口径与 spawnEnv 一致；有依据才推送；测试用 IFLOW_HOME 隔离。