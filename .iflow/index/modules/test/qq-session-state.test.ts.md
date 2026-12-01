## Responsibility
验证 QQ 任务投影 reducer 的初始值、整表替换、追加与移除。
## Coupled files
shared/messages；shared/session-state。
## Contract
覆盖 initialSessionState、newSessionState、setQqTasks、upsertQqTask、removeQqTask。
## Invariants
会话切换不清空 qqTasks；新任务从尾部追加且顺序稳定。