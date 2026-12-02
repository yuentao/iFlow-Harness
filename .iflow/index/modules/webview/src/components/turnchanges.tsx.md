# TurnChanges.tsx

## Responsibility
每轮结束的工具 diff 变更摘要卡：文件数、增删行总数、每文件一行，点击打开编辑器。

## Coupled files
- `webview/src/components/ui.tsx`
- `webview/src/store.ts`
- `webview/src/use-host-message.ts`
- `webview/src/i18n.ts`
- `webview/src/format.ts`
- `shared/messages.ts`
- `shared/turn-changes.ts`

## Contract
导出 memo 化的 `TurnChanges`（props: `sessionId`, `userBlockId`）。请求 id 形如 `turn-changes-<n>`；回滚支持 files / conversation / both 三种。

## Invariants
使用原子 selector 订阅，避免每次快照 patch 全量重渲染。`EMPTY_BLOCKS` / `EMPTY_CHECKPOINTS` 为稳定空回退。仅最新轮且 `canReviewTurn` 成立时可评审；`checkpoint.partial` 时不可回滚文件。
