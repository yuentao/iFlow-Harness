# test/super-worktree-root.test.ts

## Responsibility
验证 super worktree 根目录移出主仓目录树的选址、安全探测、slug 截断与回退规则。

## Coupled files
- `src/panel/worktree.ts`

## Contract
覆盖 `externalSuperWorktreeRoot`、`homeSuperWorktreeRoot`、`isSuperWorktreeRootSafe`、`resolveSuperWorktreeRoot`、`sanitizeWorktreeName`；fs 探测以命中路径集合注入。

## Invariants
新根为主仓兄弟目录；祖先链命中 `AGENTS.md`/`IFLOW.md`/`.git` 即判不安全；slug 截断到 24 字符；空标题回退 `task`；不安全时回退 CLI 全局目录。
