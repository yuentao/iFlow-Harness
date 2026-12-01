## Responsibility
Vitest 用例覆盖 QQ 任务投影（Wave2-B）的会话态 reducer。

## Coupled files
shared/messages.ts
shared/session-state.ts

## Contract
initialSessionState / newSessionState 均带 qqTasks。setQqTasks 整表替换并返回行数。upsertQqTask 返回投影下标。

## Invariants
会话切换不清空 qqTasks，与 superSessions 同语义。新任务恒从尾部追加，顺序稳定。