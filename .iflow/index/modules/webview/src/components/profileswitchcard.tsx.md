## Responsibility
配置切换选择对话框。替换原生 showWarningMessage；提供停留当前会话、开启新会话、取消三种出口。
## Coupled files
依赖 shared messages 与同目录 ui、i18n、store。
## Contract
接收 PendingProfileSwitchUi；导出 ProfileSwitchCard；点击后发送 respondProfileSwitch，带 id 与 keepSession。
## Invariants
首次点击后加乐观锁并禁用按钮；取消时调用 clearPending；无倒计时，等待用户决定。