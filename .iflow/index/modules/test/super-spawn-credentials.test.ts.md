## Responsibility
验证子会话 ACP 进程的凭据隔离与解析顺序：密钥不进入子进程 env，认证经 authenticate 消息完成。

## Coupled files
`src/panel/panel.ts`、`test/mock-acp-agent.mjs`、`shared/super-agent.ts`

## Contract
构造假 ExtensionContext 与工作区配置，调用 spawnChild、resolveWorkspaceHandshakeCreds、prepareSuperSpec、resolveSuperSpawnPlan 并读取 auth/env 转储。

## Invariants
子进程 env 不含任何密钥；零配置、kernel 指针与 legacy profiles 有确定优先级；live 模型探测失败时降级而不阻断启动。
