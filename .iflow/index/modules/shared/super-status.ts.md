# shared/super-status.ts

## Responsibility
子会话终态词表的单一真源：状态类型、终态集合、别名表、归一化与终态判定。

## Coupled files
零 import。shared/super-agent.ts 与 src/qq/wiring.ts 的原定义改为 re-export 本文件。

## Contract
导出 SuperStatus、三张状态表与 superStatusKey、normalizeSuperStatus、isTerminalSuperStatus 三个判定函数。

## Invariants
completed / failed / cancelled 为终态。别名 done / error / aborted / interrupted / merged 映射后为终态。canceled 刻意不入别名表。空值、未知值、非终态返回 false。
