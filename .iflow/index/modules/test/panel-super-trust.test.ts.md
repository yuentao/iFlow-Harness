## Responsibility
完全信任子会话回归：buildTaskPrompt brief、子会话 settings 与 MCP 策略、子 shell 命令分类，以及 spawnMerge 去重。

## Coupled files
`src/panel/super-agent.js`（SuperAgentManager、buildTaskPrompt）、`shared/super-agent.js`（superIsolationLabel）、`shared/super-agent-guard.js`（classifyChildShellCommand）、`shared/super-tool-policy.js`、`src/acp/client.js`。

## Contract
文件级 `vi.setConfig` 将超时放宽到 60000。makeRepo 用真实 git 建仓，FakeClient 只实现 manager 触及的接口，afterAll 清理临时根目录。

## Invariants
fullTrust 隔离把允许根与包含目录下发给子会话。mergeChild 上下文的命令判定不同于普通子会话。同源重复 merge 不重复创建。