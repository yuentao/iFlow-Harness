## Responsibility
跨平台 OS 通知投递，调用 terminal-notifier/SnoreToast 或 osascript 回退。
## Coupled files
shared/notifications.ts
## Contract
导出 sendOsNotification、sanitizeNotifyText、buildTerminalNotifierArgs、buildSnoreToastArgs、OS_NOTIFY_OPEN_URI。
## Invariants
通知文本去 ANSI 并压空白，最长 180 字符；spawn 有 5s 保护；缺失二进制时回退。