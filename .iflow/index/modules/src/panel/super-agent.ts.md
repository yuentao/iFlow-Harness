## Responsibility
Super-agent 子代理编排：spawn 策略、权限审批、MCP 就绪等待、看门狗、结果回归与残留清理。

## Coupled files
`src/panel/super-store.ts`, `src/panel/panel.ts`, `src/acp/`

## Contract
导出 `SuperAgentManager`、`resolveSpawnPolicy`、`superMergeChildPolicy`、`waitForChildMcpReady`、`awaitSuperPermissionDecision`、`buildTaskPrompt` 与超时/上限常量。

## Invariants
权限等待上限 `SUPER_PERMISSION_TIMEOUT_MS`；失败分类由 `classifySuperFailureKind` 决定重试与否。