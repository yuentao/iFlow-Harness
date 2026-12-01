## Responsibility
Super 面板聚合，计算计数、用量、诊断时间线、wave 与分组。

## Coupled files
未从摘录确认其他文件。

## Contract
导出 `buildSuperBoardAggregate`、`countSuperBoardSessions`、`sumSuperBoardUsage`、`groupSuperBoardSessions`。

## Invariants
默认 run id 为 `default`；默认 wave 为 `0`；诊断摘要按类型计数。