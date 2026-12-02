## Responsibility
每个完成轮次末尾的行内变更文件摘要卡：文件数、行数、每文件一行。

## Coupled files
依赖 `../../../shared/messages`、`../../../shared/turn-changes`、`./ui`、`../store`、`../use-host-message`、`../i18n`、`../format`、`react`、`lucide-react`。

## Contract
导出 memo 包装的 `TurnChanges`，props 为 `sessionId` 与 `userBlockId`；点击行只打开编辑器，不内联 diff。

## Invariants
原子选择器与稳定空数组避免每个 patch 重渲染；请求 id 形如 turn-changes-N；回滚模式 files/conversation/both 以 checkpoint 且非 partial 为前提。