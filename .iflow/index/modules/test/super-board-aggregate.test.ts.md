## Responsibility
node 环境单测：看板波次聚合纯逻辑。
## Coupled files
shared/super-board.ts；shared/super-agent.js
## Contract
按 runId 分组、按 wave 分层；统计口径与 summarizeSuperSessions / sumSuperUsage 一致。
## Invariants
纯函数不改入参、不返回可变共享引用；诊断按 kind 汇总；最近一条错误可取。