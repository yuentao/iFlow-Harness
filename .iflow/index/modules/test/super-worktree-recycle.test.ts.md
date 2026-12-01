## Responsibility
验证 Super Agent 子会话 worktree 的终态回收、保留上限与失败/取消不回收。
## Coupled files
src/panel/super-agent.js、src/acp/client.js、src/acp/protocol.js、shared/super-agent.js
## Contract
真实 git 建仓与 worktree；覆盖 keepWorktree 默认/保留、脏目录、maxKeep、失败/取消。
## Invariants
completed 默认删目录留分支；脏目录不删；maxKeep=1 只留最新；failed/cancelled 不回收。