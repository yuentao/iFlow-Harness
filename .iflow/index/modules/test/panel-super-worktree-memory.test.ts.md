## Responsibility
覆盖 super worktree 落点选择与 AGENTS.md/IFLOW.md 记忆文件防双份注入。

## Coupled files
依赖 resolveSuperWorktreeRoot、externalSuperWorktreeRoot、homeSuperWorktreeRoot 等符号。

## Contract
纯路径计算与 probe 桩验证外部落点、回退落点及祖先链检查。

## Invariants
外部落点不安全时回退全局 per-repo 子树且不在主仓内；祖先链检查到全局目录即终止。