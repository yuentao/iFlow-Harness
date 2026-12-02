## Responsibility
node 纯逻辑单测：groupSuperBoardSessions 按 runId 分组、组内按 wave 分层、统计口径与 summarizeSuperSessions/sumSuperUsage 一致、诊断按 kind 汇总、buildSuperBoardAggregate 纯函数性。

## Coupled files
`shared/super-board.ts`
`shared/super-agent.ts`

## Contract
导入 shared/super-board.js 与 shared/super-agent.js；覆盖默认组/默认波次常量、失败分类与重试/阻塞判定。

## Invariants
聚合不改入参；无 runId 归默认组，组按最早创建时间排序；旧数据无 undefined/NaN。