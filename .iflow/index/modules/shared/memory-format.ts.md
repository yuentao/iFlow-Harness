## Responsibility
定义记忆文本的归档标题、代码块围栏状态机、事实归一化与归档追加规则。

## Coupled files
shared/memory-curate.ts、src/memory/extract.ts

## Contract
导出 ARCHIVED_MARKER、FENCE_LINE、createFenceState、advanceFence、normalizeFact、appendArchivedSection。

## Invariants
零 VSCode/Node 依赖；代码块围栏仅在同字符且长度不少于开启符时闭合；normalizeFact 不落盘。