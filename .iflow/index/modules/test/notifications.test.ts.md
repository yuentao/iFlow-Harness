## Responsibility
验证 OS 通知策略、用户注视判断与通知门控节流。

## Coupled files
无直接耦合文件；直接测试通知模块导出。

## Contract
覆盖 osNotifyAllowed、isUserWatching、gateOsNotification、initOsNotifyGate、isDuplicateNotificationBlock 及节流常量。

## Invariants
off 阻止所有事件；approvals 仅放行审批与问题；未知设置失败关闭；面板可见且窗口聚焦时不通知。