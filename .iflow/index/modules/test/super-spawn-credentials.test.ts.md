## Responsibility
覆盖子会话 spawn 的凭证解析、环境变量脱敏和 live 模型服务降级。

## Coupled files
test/mock-acp-agent.mjs

## Contract
验证零配置、活动凭证、内核指针与任务模型的解析优先级。

## Invariants
子进程环境不泄露密钥；live 服务失败或空响应时按降级路径处理。