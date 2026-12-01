## Responsibility
校验 super worktree 根目录外移：默认根位置、祖先链安全检查、名称 slug 截断与不安全时回退。

## Coupled files
src/panel/worktree.ts

## Contract
用注入式 exists 探测构造命中集合；断言新根为主仓兄弟目录、AGENTS.md/IFLOW.md/.git 判不安全、通过检查才选新位置。

## Invariants
slug 截断到 24 字符；空标题回退 `task`；回退目标是 CLI 全局目录而非主仓内。
