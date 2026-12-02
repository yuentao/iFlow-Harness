# shared/super-status.ts

## Responsibility
定义子会话状态类型、规范终态、历史别名映射与终态判定的单一真源。

## Coupled files
本模块零 import；摘要注释提及 shared/super-agent.ts 与 src/qq/wiring.ts。

## Contract
导出 SuperStatus、SUPER_TERMINAL_STATUSES、SUPER_STATUS_ALIASES 及判定函数。

## Invariants
规范终态为 completed/failed/cancelled；canceled 不纳入别名表以免改变判定。