## Responsibility
操作系统通知的纯门控：事件分级、正在查看 / 焦点 / 节流 / 内容冷却判定。

## Coupled files
无内部 import；宿主读 panel visible 后调用 gateOsNotification。

## Contract
导出 OsNotifyEvent、osNotifyAllowed、initOsNotifyGate、gateOsNotification、isUserWatching、isDuplicateNotificationBlock、OsNotifyGate、OsNotifyBlockReason。

## Invariants
节流 5_000ms、内容冷却 60_000ms；approval 与 question 属 approvals 层；childDone 与 superReport 仅在 all 层。
