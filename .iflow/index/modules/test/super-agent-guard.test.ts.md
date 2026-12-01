## Responsibility
子会话 shell 命令、工具调用与文件写入护栏的分类回归。

## Coupled files
- shared/super-agent-guard.ts

## Contract
`classifyChildShellCommand`、`classifyChildToolCall`、`classifyChildFileWrite` 返回放行或拒绝判定。

## Invariants
worktree 外写入与 `node_modules` 软链替换被拒；合并档只放行只读 git 命令。