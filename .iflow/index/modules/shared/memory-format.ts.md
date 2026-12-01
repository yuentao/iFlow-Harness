## Responsibility
共享记忆文本规则：归档标记、围栏跟踪、事实规范化与归档段追加。
## Coupled files
`shared/memory-curate.ts` 复用本模块；`src/memory/extract.ts` 复用 `normalizeFact`。
## Contract
导出 `ARCHIVED_MARKER`、`FENCE_LINE`、`FenceState`、`createFenceState`、`advanceFence`、`normalizeFact`。
## Invariants
零 VSCode/Node 依赖；围栏仅由同字符且长度不短于开启者的标记关闭；规范化仅用于判重。