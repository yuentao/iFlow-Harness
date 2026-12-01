## Responsibility
提供无副作用的系统级 OS 通知门控逻辑，按事件等级、窗口焦点与节流冷却判定是否弹窗。

## Coupled files
无内部文件依赖（纯逻辑模块，大纲仅展示本文件导出）。

## Contract
导出 OsNotifyEvent、OsNotifyGate、osNotifyAllowed、initOsNotifyGate、isUserWatching、gateOsNotification。

## Invariants
同事件节流 5000ms，同内容冷却 60000ms；approval 与 question 归入审批层，其余归入 all。