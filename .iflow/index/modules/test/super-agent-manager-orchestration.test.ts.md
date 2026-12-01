## Responsibility
覆盖编排、权限/计划模式/用户问答回调、取消、队列与用量统计。
## Coupled files
src/panel/super-agent.js；shared/super-agent.js；shared/messages.js；src/acp/client.js。
## Contract
FakeClient 回调驱动权限、计划、问答、取消与 dispose 流程。
## Invariants
问答响应经 respond 回填；重复 cancel 幂等；超过并发上限的 spawn 排队；tokens 记录 usage。