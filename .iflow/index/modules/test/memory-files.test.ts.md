## Responsibility
覆盖 `files` 的托管事实追加、解析、删除、路径校验与原子写。

## Coupled files
`src/memory/files.js`。

## Contract
`appendFact` 维护 `MEMORY_MARKER` 区块；`parseFacts`/`deleteFacts` 只处理区块内条目；`writeAtomic` 写入。

## Invariants
新 marker 与已有内容空行分隔；插入位于下一标题前；`isWithin` 防越界；空事实不写入。