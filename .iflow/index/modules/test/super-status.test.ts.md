## Responsibility
契约测试：钉住 `shared/super-status.ts` 单一真源，并校验 `src/qq/wiring.ts` 复用终态与别名表。

## Coupled files
`shared/super-status.ts`、`shared/super-agent.ts`、`src/qq/wiring.ts`。

## Contract
覆盖规范终态/别名表、`superStatusKey`、`normalizeSuperStatus` 与 `isTerminalSuperStatus`。

## Invariants
规范终态为 `completed`/`failed`/`cancelled`；`canceled` 不算终态；比较做 trim+小写；旧词表逐字一致。