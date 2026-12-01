## Responsibility
ChatPanel 审批差异预览测试。

## Coupled files
摘要未确认可引用的其它仓库相对耦合路径。

## Contract
覆盖 `shownApproval`、`permissionRequest` 与待处理审批 UI。

## Invariants
使用临时 storageDir；mock vscode context/watchers；拒绝超大 diff。