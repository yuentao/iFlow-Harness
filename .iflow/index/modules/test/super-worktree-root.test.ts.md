## Responsibility
验证 Super Agent worktree 根目录移出主仓目录树的安全解析与回退。
## Coupled files
src/panel/worktree.js
## Contract
覆盖 externalSuperWorktreeRoot、isSuperWorktreeRootSafe、sanitizeWorktreeName、resolveSuperWorktreeRoot。
## Invariants
新根为主仓兄弟目录；祖先链标记命中判不安全；slug 截断 24；不安全回退全局目录。