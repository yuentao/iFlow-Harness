## Responsibility
共享记忆文本规则：围栏跟踪、重复检测归一化、追加归档区。零 VSCode/Node 依赖。
## Coupled files
`shared/memory-curate.ts`、`src/memory/extract.ts`（注释说明复用本模块规则）。
## Contract
导出 `ARCHIVED_MARKER`、`FENCE_LINE`、`FenceState`、`createFenceState`、`advanceFence`、`normalizeFact`、`appendArchivedSection`。
## Invariants
归一化结果仅用于比较；围栏须同字符且长度不短于开启者才关闭；归档写在文件末尾区。