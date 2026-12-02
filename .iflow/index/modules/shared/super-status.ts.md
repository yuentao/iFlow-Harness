## Responsibility
子会话终态词表的单一真源：规范状态集合、历史别名表、归一化与终态判定，零 import 纯逻辑。

## Coupled files
`shared/super-agent.ts`
`src/qq/wiring.ts`

## Contract
导出 `SuperStatus`、`SUPER_TERMINAL_STATUSES`、`SUPER_STATUS_ALIASES`、`QQ_SUPER_TERMINAL_STATUSES`、`superStatusKey`、`normalizeSuperStatus`、`isTerminalSuperStatus`。

## Invariants
`canceled`（美式）刻意不进别名表。非终态、未知值、空串、null、undefined 一律判 false。别名键一律小写。