## Responsibility
子会话终态词表的单一真源；提供状态归一化与终态判定。

## Coupled files
`shared/super-agent.ts` 与 `src/qq/wiring.ts` 可 re-export 本模块；本模块零 import。

## Contract
导出 `SuperStatus`、终态/别名常量及 `normalizeSuperStatus`、`isTerminalSuperStatus`。

## Invariants
`canceled` 不进别名表；未知/空值判为非终态；别名只收录旧词表已有项。