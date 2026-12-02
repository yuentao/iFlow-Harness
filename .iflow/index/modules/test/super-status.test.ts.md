## Responsibility
固化 `shared/super-status.ts` 为终态唯一真源；校验规范终态集、别名表与 QQ 词表与改前逐字一致。

## Coupled files
`shared/super-status.ts`
`shared/super-agent.ts`
`src/qq/wiring.ts`

## Contract
导入 `SUPER_TERMINAL_STATUSES`、`SUPER_STATUS_ALIASES`、`QQ_SUPER_TERMINAL_STATUSES`、`superStatusKey`、`normalizeSuperStatus`、`isTerminalSuperStatus` 等；断言 `isTerminalSuperStatus` 与 `qqSuperStatusKey` 行为。

## Invariants
规范终态固定为 `completed`/`failed`/`cancelled`。美式 `canceled` 刻意不入别名表，必须判 false。大小写与空白经 trim+小写归一。
