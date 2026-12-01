## Responsibility
覆盖 Super Agent 隔离释放与残留清扫：无提交仍释放、失败重试、脏工作目录保留、孤儿/未并入保留。

## Coupled files
panel super-agent、worktree 模块、acp 类型、vitest；跑真实 git。

## Contract
验证 releaseIsolation 与 sweepStaleWorktrees 的判定和 released 标记。

## Invariants
释放失败不误标 released；脏工作目录不删；未并入分支保留；已并入且无独有提交可删。