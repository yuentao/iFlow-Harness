## Responsibility
回归 QQ 出站投递的双通道回退与平台错误码留痕。

## Coupled files

## Contract
被动失败回退主动；主动失败回退被动并带 msg_id；双失败写 `task_result_undelivered` 与 `deliveryError`、toast 与错误码。

## Invariants