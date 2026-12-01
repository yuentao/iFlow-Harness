# test/super-status.test.ts

## Responsibility
校验 super-status 是终态判定的单一真源；对齐旧 super-agent 三终态与旧 wiring 八项别名词表。

## Coupled files
- src/qq/wiring.ts

## Contract
导入 SUPER_TERMINAL_STATUSES、SUPER_STATUS_ALIASES、QQ_SUPER_TERMINAL_STATUSES 与 isTerminalSuperStatus 等判定并逐项断言。

## Invariants