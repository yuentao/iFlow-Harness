## Responsibility
覆盖 Super Agent 子进程 spawn 的凭据解析、注入与环境清理。
## Coupled files
- `test/mock-acp-agent.mjs`
## Contract
断言子进程认证/环境转储不含密钥；零配置、kernel pointer、active creds、legacy profiles、任务模型覆盖与 live server 降级路径。
## Invariants
密钥不写入子进程环境；凭据来源优先级与回退路径受测试约束。