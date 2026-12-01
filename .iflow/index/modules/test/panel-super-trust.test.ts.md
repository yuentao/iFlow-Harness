## Responsibility
回归 Super Agent 完全信任、子会话命令分类、合并子会话与 MCP/设置信任策略。

## Coupled files
`src/panel/super-agent.js`、`shared/super-agent.js`、`shared/super-agent-guard.js`、`shared/super-tool-policy.js`。

## Contract
拉起真实 git，验证 `buildTaskPrompt`、`classifyChildShellCommand`、`buildChildSessionSettingsForTrust`、`effectiveMcpServerNamesForTrust` 与合并派发。

## Invariants
完全信任隔离标记写入任务提示；普通任务不继承完全信任；合并子会话走受控命令分类与策略。