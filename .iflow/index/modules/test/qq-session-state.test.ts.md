# test/qq-session-state.test.ts

## Responsibility
QQ 任务投影 reducer 单元测试。覆盖 initialSessionState、newSessionState、setQqTasks、upsertQqTask、removeQqTask。

## Coupled files
`shared/session-state.ts`, `shared/messages.ts`, `vitest.config.ts`

## Contract
导入 newSessionState、removeQqTask、setQqTasks、upsertQqTask。构造 QqTaskUi fixture 并断言投影下标与顺序。

## Invariants
会话切换不清空 qqTasks。新任务从尾部追加。
