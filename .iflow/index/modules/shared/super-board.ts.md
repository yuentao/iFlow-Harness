## Responsibility
聚合 Super 看板；统计会话、用量、波次、分组、诊断与失败时间线。

## Coupled files
依赖 `shared/super-agent.ts` 的 `SuperSessionUi`。

## Contract
导出 `SUPER_BOARD_DEFAULT_RUN_ID`、`countSuperBoardSessions`、`sumSuperBoardUsage`、`buildSuperBoardAggregate`。

## Invariants
默认 run 为 `default`；默认 wave 为 0；失败类型含 `retryable`/`terminal`/`blocked`/`interrupted`。