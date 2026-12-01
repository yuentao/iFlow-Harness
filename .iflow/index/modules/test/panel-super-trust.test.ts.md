## Responsibility
回归测试 Super Agent 完全信任隔离、子会话设置与 merge 派生策略。
## Coupled files
src/panel/super-agent.js、shared/super-agent-guard.js、shared/super-tool-policy.js。
## Contract
覆盖 fullTrust 隔离提示、子会话 allowedRoots/includeDirectories、shell 命令分类与 MCP 服务器名过滤。
## Invariants
使用真实 git 仓库与假 AcpClient；测试超时放宽到 60 秒，merge 派生按信任上下文分类。