## Responsibility
定向回归附件 base64 合法性、自动压缩的按会话归属，以及审批/提问回包按 id 精确路由。

## Coupled files
- `src/panel/panel.ts`
- `shared/messages.ts`

## Contract
断言 stageFiles 的 base64 数据处理、maybeAutoCompressOnIdle 的 per-session 行为与 pendingApprovals、pendingQuestions 按 id 路由。

## Invariants
不存在跨请求串台；自动压缩状态按会话 id 隔离。
