## Responsibility
覆盖 `src/memory/discovery` 的记忆文件发现顺序与 role 标注。

## Coupled files
仅用 `node:fs`、`node:os`、`node:path` 创建临时目录。

## Contract
顺序为全局、项目祖先、递归匹配、legacy；`maxRecursiveFiles` 限制递归数量。

## Invariants
`afterEach` 清理临时目录；隐藏目录与 worktree 被跳过。