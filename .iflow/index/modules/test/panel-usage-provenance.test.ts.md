## Responsibility
覆盖用量来源标签接线：面板解析出的窗口/成本 provenance 与数值一同进入 `SessionUsageUi.sources`。

## Coupled files
`src/panel/panel.js`、`src/acp/cli-tokens-limit.js`、`shared/session-state.js`、`shared/model-metadata.js`、`test/vscode-stub.js`。

## Contract
调用真实 `ChatPanel` 的 `resolveUsageContext` 与 `refreshSessionUsage` 规约器，经 `setConfigOverrides` 注入配置。

## Invariants
下游 contextUsed/split 标签不受扰动；`IFLOW_HOME` 环境变量在用例后恢复。