## Responsibility
QQ 主会话迟到补发回归：等待过久不等于定终局，子会话未跑完时保留 awaiter，真最终轮的 summary 逐字投递。

## Coupled files
依赖 `src/panel/panel.js` 的 ChatPanel、`src/qq/store.js` 的 QqTaskStore、`shared/super-agent.js` 的 SuperReport 与 SuperSessionUi、`test/vscode-stub.js`。

## Contract
读 qqRoot 下 events.ndjson，断言 task_final_rescue_deferred 与 task_answer_delivered 事件及来源标注（final-report / rescue / intermediate）。

## Invariants
rescueDue 只放宽提示词，final 仅由 pendingCount===0 决定；硬上限到点仍降级为进行中措辞，不写 succeeded 与 resultDeliveredAt。