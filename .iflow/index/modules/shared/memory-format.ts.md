## Responsibility
维护记忆 Markdown 的代码围栏状态与归档段落写入。

## Coupled files
摘录中未见 import。

## Contract
导出 ARCHIVED_MARKER、FENCE_LINE、createFenceState、advanceFence、normalizeFact、appendArchivedSection。

## Invariants
围栏内的行不视为事实；归档条目写入 "## Archived Memories" 段。