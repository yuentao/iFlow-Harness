## Responsibility
纯函数实现 OS 通知门控策略与节流状态。
## Coupled files
未在摘要中确认具体耦合文件。
## Contract
导出 `OsNotifyEvent`、`OsNotifyGate`、`initOsNotifyGate`、`gateOsNotification`。
## Invariants
审批/提问属阻断层；节流 5 秒；内容冷却 60 秒；面板可见或窗口聚焦时不通知。