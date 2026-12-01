## Responsibility
配置切换选择对话框：停留在当前会话、开启新会话、取消；替代原生警告框，采用居中模态。
## Coupled files
依赖 `shared/messages` 的 `PendingProfileSwitchUi`。
## Contract
导出 `ProfileSwitchCard`；接收 `PendingProfileSwitchUi`；发送 `respondProfileSwitch`，`keepSession` 为布尔或 `null`。
## Invariants
首次点击后锁定按钮；取消时调用 `clearPending()`；X/Escape/背景不关闭，仅两个选项与取消可退出。