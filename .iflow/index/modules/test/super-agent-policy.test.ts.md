## Responsibility
验证 Super Agent 的 spawn 策略、权限响应、退出计划模式与合并子策略。

## Coupled files
`src/panel/super-agent.js`、`src/acp/client.js`、`src/acp/protocol.js`、`shared/super-agent.js`。

## Contract
对 resolveSpawnPolicy、resolvePermissionResponse 等导出做定点断言，并用 FakeClient 触达回调。

## Invariants
非法策略回退；权限请求只接受允许选项；FakeClient.prompt 不结束。