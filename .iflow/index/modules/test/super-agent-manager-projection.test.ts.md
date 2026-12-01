## Responsibility
覆盖会话投影、todos 同步、长任务摘要与列表投影。
## Coupled files
src/panel/super-agent.js；shared/super-agent.js；shared/messages.js；src/acp/client.js。
## Contract
FakeClient 发送 plan 更新，经 manager.list 读取会话投影。
## Invariants
plan entries 映射为 todos；manager.list("main-1") 返回投影；长 task 仍可生成投影。