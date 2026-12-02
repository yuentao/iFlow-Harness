## Responsibility
设置页记忆分区：展示全局/项目记忆文件、事实列表、编辑保存、整理与知识生成触发。

## Coupled files
- `webview/src/components/ui.tsx`
- `shared/messages.ts`

## Contract
- 导出 `MemorySection({ onHeader })`；通过 `saveMemoryFile` 等消息写回宿主。
- 事实折叠阈值 `FACT_COLLAPSE_THRESHOLD = 3`。

## Invariants