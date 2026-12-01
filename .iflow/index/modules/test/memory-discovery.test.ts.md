## Responsibility
覆盖 `discoverMemoryFiles` 的全局、项目祖先、递归匹配与 legacy 文件发现顺序。

## Coupled files
`src/memory/discovery.js`。

## Contract
返回项区分 `scope`、`role`、`injected`、`editable`；全局顺序为 AGENTS.md、IFLOW.md、memory.md。

## Invariants
项目祖先按根到 cwd 排序；递归匹配受 `maxRecursiveFiles` 限制。