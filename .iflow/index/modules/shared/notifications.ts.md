## Responsibility
纯函数 OS 通知门控：设置、焦点、节流、内容冷却与重复判定。
## Coupled files
输入未列出 import 目标；未确认其他耦合文件。
## Contract
导出 `OsNotifyEvent`、`OsNotifyGate`、`initOsNotifyGate`、`gateOsNotification`、`osNotifyAllowed`、`isUserWatching`。
## Invariants
节流 5,000ms；内容冷却 60,000ms；审批/提问走审批层；完成类受焦点门控。