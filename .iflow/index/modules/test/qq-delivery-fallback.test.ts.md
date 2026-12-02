## Responsibility
回归 QQ 出站双通道回退，覆盖被动/主动失败回退与最终答复未投递留痕。

## Coupled files
`src/qq/service.js`、`src/qq/qqbot/adapter.js`、`src/panel/qqbot-host.js`、`src/qq/store.js`、`shared/qq-task.js`、`src/qq/config.js`、`src/qq/adapter/types.js`。

## Contract
用内存 `QqTaskStore`、假宿主与假传输驱动 `QqService`、`QqBotAdapter`、`deliverViaQqBotAdapter`，断言投递文本、事件与健康详情。

## Invariants
被动失败回退主动并送达；主动失败带 `msg_id` 回退被动；双失败写 `QQ_RESULT_UNDELIVERED`、`deliveryError` 与平台错误码 40054。