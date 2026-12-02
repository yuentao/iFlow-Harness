## Responsibility
覆盖子会话 spawn 时的凭据与环境解析：secrets、kernel settings、零配置指针与降级路径。

## Coupled files
`src/panel/panel.ts`、`test/mock-acp-agent.mjs`。

## Contract
`prepareSuperSpec` 与 `resolveWorkspaceHandshakeCreds` 决定下发给子进程的 auth 与 env；子进程经 mock-acp-agent 回写 authDump 与 envDump。

## Invariants
密钥不得以明文出现在子进程 env 中，`expectNoSecretInEnv` 守护该约束。宿主解析降级时发出 toast 并回落。