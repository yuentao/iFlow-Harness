## Responsibility
完全信任隔离与子会话策略回归：buildTaskPrompt 摘要、spawn 的 cwd/allowedRoots、classifyChildShellCommand 裁决。

## Coupled files
`src/panel/super-agent.js`, `shared/super-agent.js`, `shared/super-agent-guard.js`, `shared/super-tool-policy.js`, `src/acp/client.js`

## Contract
拉起真实 git 进程建仓与 worktree；文件级放宽超时 60000ms；afterAll 清理临时根目录。

## Invariants
完全信任隔离携带 `fullTrust: true`；mergeChild 上下文与普通子会话的 shell 裁决不同。