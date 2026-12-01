## Responsibility
端到端测试委派载荷解析与波次规划。

## Coupled files

## Contract
覆盖依赖链两波、`batch` 分波、悬空依赖块级错误。

## Invariants
`parseSuperDelegationPayload` 拒绝缺失依赖；`planSuperWaves` 返回 `mode`、`waves`、`taskWave`、`issues`。