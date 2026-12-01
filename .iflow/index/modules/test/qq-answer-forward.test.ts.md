## Responsibility
测试 QqService 远程任务问题转发、答案回填与 createQqServiceHost 行为。

## Coupled files
src/qq/service.js、src/qq/panel-host.js、src/qq/store.js、src/qq/adapter/types.js、src/qq/config.js、shared/qq-task.js。

## Contract
使用 MemoryStore 与假 host 端口；断言 delivered/answered/mainAnswered 调用及 formatQqQuestionNotice。

## Invariants
覆盖 answer port 缺失/抛错、问题超时、main/remote 通道；使用 dispatchGate 控制并发。