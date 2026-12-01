## Responsibility
覆盖 SuperAgentManager 并发上限与清理门控。覆盖 commit-gated dispose 场景。

## Coupled files

## Contract
验证超过并发上限的 spawn 排队。验证 cleanup 在提交前拒绝。验证 hang 会话不阻塞第二会话。

## Invariants
DEFAULT_MAX_CONCURRENT_SUPER_SESSIONS 限制同时运行数。cleanup 返回拒绝原因。临时 worktree 根由测试注入。