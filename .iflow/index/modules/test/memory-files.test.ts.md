## Responsibility
单元测试 `src/memory/files.js` 的事实追加、解析、删除、原子写入与路径判定。

## Coupled files
`src/memory/files.js`

## Contract
覆盖 `appendFact`、`parseFacts`、`deleteFacts`、`isWithin`、`displayPathFor`、`resolveContextFileNames`、`sha256`、`writeAtomic`、`MEMORY_MARKER`。

## Invariants
空事实被忽略。新 marker 与既有内容之间空一行。符号链接越界由 `isWithin` 拒绝。