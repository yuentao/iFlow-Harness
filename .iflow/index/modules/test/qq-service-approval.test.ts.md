## Responsibility
测试 QqService 审批桥：验证码放行、审批回执首行展示标题、`/qq approve|deny` 命令参数保留短 id。

## Coupled files
`test/qq-service.fixtures.ts`, `src/panel/super-agent.ts`, `shared/qq-task.ts`

## Contract
依赖 `makeService`、`inbound`、`waitFor`、`lastTask`、`APPROVAL_CODE_PATTERN` 与会话 `onPermission` 回调。

## Invariants
正确验证码返回 `allow_once` 且任务收尾成功。回执首行为任务标题展示位。命令参数仍使用短任务 id。
