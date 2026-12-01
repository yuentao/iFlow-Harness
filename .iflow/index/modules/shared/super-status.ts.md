## Responsibility
子会话终态词表的单一真源；零 import，纯逻辑。

## Coupled files
shared/super-agent.ts 与 src/qq/wiring.ts 复用本模块导出。

## Contract
导出 SuperStatus、终态/别名常量与 superStatusKey、normalizeSuperStatus、isTerminalSuperStatus。

## Invariants
completed/failed/cancelled 及历史别名判为终态；canceled 不进别名表；未知、空值返回 false。