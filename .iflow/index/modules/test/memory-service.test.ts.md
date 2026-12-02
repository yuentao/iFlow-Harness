## Responsibility
`MemoryService` 的 UI 状态推送、注入上下文、抽取与事实改写/归档/恢复测试。

## Coupled files
`src/memory/service.ts`, `src/memory/backup.ts`, `src/memory/files.ts`, `shared/messages.ts`

## Contract
收集 `HostToWebview` 消息断言 `memoryState`/`memorySaved`/`memoryCandidates`；调用 `rewriteFacts`、`archiveFacts`、`restoreFromBackup`。

## Invariants
临时目录在 `afterEach` 清理。测试断言 `MEMORY_MARKER` 段落与冲突错误。
