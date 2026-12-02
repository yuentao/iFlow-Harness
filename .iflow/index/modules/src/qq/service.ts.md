## Responsibility
QQ 远程任务编排服务。负责派发、结果投递、审批问答、主会话注入、去重与限流。

## Coupled files
`src/qq/settings-host.ts`
`src/qq/qqbot/bind.ts`
`src/qq/qqbot/protocol.ts`
`src/qq/qqbot/ws-transport.ts`

## Contract
导出 `QqServiceHost`、`QqServiceOptions`、`QqServiceDispatchInput`/`Result`、`QqServiceDeliverInput`、`QqServiceTaskOutcome`、`QqRemoteQuestion`、`QqMainInjectInput`/`Result`、`QqDiscardResult`、`formatQqQuestionNotice`、`buildQqMainPrompt`、`qqDetailProfile`。导出审批/回答超时、尝试次数、投递重试、保留天数与幂等 TTL 等常量。

## Invariants
审批超时 `QQ_APPROVAL_TIMEOUT_MS` 为分钟数乘以 60_000。投递最多重试 `QQ_DELIVERY_ATTEMPTS` 次。已投递指纹、限流发送者与幂等键追踪均有数量上限。主会话注入超时 `QQ_MAIN_INJECT_TIMEOUT_MS` 为两小时。
