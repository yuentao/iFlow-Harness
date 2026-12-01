## Responsibility
覆盖 Super Agent 子会话 worktree 的终态默认回收与保留上限，跑真实 git 建仓与 worktree。

## Coupled files
src/panel/super-agent.ts、src/acp/client.ts、src/acp/protocol.ts、shared/super-agent.ts

## Contract
用 FakeClient 与 SuperAgentManager 驱动；断言 released/recycled、分支保留、脏工作树不删、maxKeep 上限、failed/cancelled 不回收。

## Invariants
文件级 testTimeout 与 hookTimeout 均为 60000；worktree 建在 `.iflow/super/worktrees/`；分支名 `iflow/super/<name>`。
