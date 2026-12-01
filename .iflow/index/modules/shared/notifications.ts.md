## Responsibility
判定是否发送操作系统通知，含开关、节流与同内容去重。

## Coupled files
摘录中未见 import。

## Contract
导出 osNotifyAllowed、initOsNotifyGate、gateOsNotification、isUserWatching、isDuplicateNotificationBlock 及常量。

## Invariants
节流 5000ms，同内容冷却 60000ms；approval 与 question 属审批级事件。