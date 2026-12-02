## Responsibility
QQ 主会话迟到补发不等价于定终局的回归测试：验证 rescueDue 只放宽提示词，final 仅由 pendingCount===0 决定。

## Coupled files
`src/panel/panel.ts` — 被测 ChatPanel。
`src/qq/store.ts` — QqTaskStore 事件落盘。
`shared/super-agent.ts` — SuperReport / SuperSessionUi。
`test/vscode-stub.ts` — setConfigOverrides。

## Contract
用 FakeQqService 与 FakeManager 注入子会话状态。读取 qqRoot 下 events.ndjson 断言事件类型。

## Invariants
补发让路与降级写 `task_final_rescue_deferred`。每次投递写 `task_answer_delivered` 并标注 final-report / rescue / intermediate 来源。
