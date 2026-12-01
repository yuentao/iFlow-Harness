## Responsibility
纯逻辑单测：shared/super-board 的按 runId 分组、按 wave 分层与诊断汇总，node 环境零 React、零 DOM。

## Coupled files
shared/super-board.ts；shared/super-agent.ts

## Contract
覆盖 groupSuperBoardSessions、aggregateSuperBoardWaves、buildSuperBoardAggregate、summarizeSuperBoardDiagnostics、collectSuperBoardDiagnosticTimeline、countSuperBoardSessions。

## Invariants
纯函数不改入参；不返回可变共享引用；无 runId 归默认组；旧数据不崩溃；统计口径与 summarizeSuperSessions 一致。