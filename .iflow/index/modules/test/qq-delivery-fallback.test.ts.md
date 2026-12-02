## Responsibility
QQ 出站投递「双通道回退 + 平台错误码留痕」回归：被动失败退主动、主动失败退被动（带 msg_id）、双失败留痕。

## Coupled files
`src/qq/service.js`、`src/qq/qqbot/adapter.js`、`src/panel/qqbot-host.js`、`src/qq/store.js`、`shared/qq-task.js`

## Contract
使用 `QqService`、`QQ_RESULT_UNDELIVERED`、`QqBotAdapter`、`QqBotTransport`、`deliverViaQqBotAdapter` 与内存假 store。

## Invariants
平台错误码 40054（主动消息额度已用尽）必须可见于 `health().detail`。双通道失败须写 `task_result_undelivered` 事件与任务 `deliveryError`。